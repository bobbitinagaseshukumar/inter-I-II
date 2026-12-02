import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function EventsDashboardPlannerPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [refs, setRefs] = useState({ categories: [], venues: [], branches: [], sections: [] });
  const [overview, setOverview] = useState(null);
  const [events, setEvents] = useState([]);
  const [calendar, setCalendar] = useState({ events: [], holidays: [] });
  const [catForm, setCatForm] = useState({ code: '', name: '', description: '' });
  const [form, setForm] = useState({
    eventTitle: '',
    description: '',
    categoryId: '',
    eventSubtype: 'general',
    venueId: '',
    startDatetime: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16),
    endDatetime: new Date(Date.now() + 3 * 86400000 + 7200000).toISOString().slice(0, 16),
    registrationType: 'individual',
    maxParticipants: 120,
    requiresApproval: true,
    status: 'pending_approval',
  });

  const loadAll = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/events/v2/reference-options');
      const rData = rRes.data?.data || {};
      setRefs(rData);
      setForm((p) => ({
        ...p,
        categoryId: p.categoryId || rData.categories?.[0]?.id || '',
        venueId: p.venueId || rData.venues?.[0]?.id || '',
      }));

      if (mode === 'overview') {
        setOverview((await apiClient.get('/events/v2/overview')).data?.data || null);
      } else if (mode === 'calendar') {
        setCalendar((await apiClient.get('/events/v2/calendar')).data?.data || { events: [], holidays: [] });
      } else if (mode !== 'categories') {
        const stMap = { upcoming: 'upcoming', ongoing: 'ongoing', completed: 'completed', drafts: 'draft', approval: 'pending_approval', publication: 'approved' };
        setEvents((await apiClient.get('/events/v2/events', { params: { status: stMap[mode] || undefined } })).data?.data || []);
      }
    } catch {
      toast.error('Failed to load events management workspace');
    }
  }, [mode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitEvent = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/events/v2/events', {
        ...form,
        categoryId: form.categoryId ? Number(form.categoryId) : null,
        venueId: form.venueId ? Number(form.venueId) : null,
        maxParticipants: form.maxParticipants ? Number(form.maxParticipants) : null,
      });
      toast.success('College event created cleanly');
      setForm((p) => ({ ...p, eventTitle: '', description: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Event creation failed');
    }
  };

  const reviewEvent = async (id, decision) => {
    try {
      await apiClient.post(`/events/v2/events/${id}/review`, { decision });
      toast.success(`Event ${decision} executed`);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Review failed');
    }
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/events/v2/categories', catForm);
      toast.success('Event category saved');
      setCatForm({ code: '', name: '', description: '' });
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Category save failed');
    }
  };

  const c = overview?.cards || {};
  const kpis = [
    { label: 'Total Events', value: c.total_events ?? 0, to: '/dashboard/chairman/events/all' },
    { label: 'Upcoming Events', value: c.upcoming_events ?? 0, to: '/dashboard/chairman/events/upcoming' },
    { label: 'Ongoing Events', value: c.ongoing_events ?? 0, to: '/dashboard/chairman/events/ongoing' },
    { label: 'Completed Events', value: c.completed_events ?? 0, to: '/dashboard/chairman/events/completed' },
    { label: 'Pending Approvals', value: c.pending_approvals ?? 0, to: '/dashboard/chairman/events/approval' },
    { label: 'Student Registrations', value: c.total_registrations ?? 0, to: '/dashboard/chairman/events/student-registrations' },
    { label: 'Team Registrations', value: c.team_registrations ?? 0, to: '/dashboard/chairman/events/team-registration' },
    { label: 'Estimated Budget', value: `₹${Number(c.estimated_budget || 0).toLocaleString()}`, to: '/dashboard/chairman/events/budget' },
    { label: 'Paid Expenses', value: `₹${Number(c.paid_expenses || 0).toLocaleString()}`, to: '/dashboard/chairman/events/budget' },
    { label: 'Avg Feedback Rating', value: c.avg_rating ? `${c.avg_rating}/5` : '—', to: '/dashboard/chairman/events/feedback' },
  ];

  const titles = {
    overview: 'Events & Campus Activities Command Center',
    all: 'All College Events Registry',
    create: 'Create New College Event / Activity',
    categories: 'Configurable Event Categories',
    calendar: 'Integrated College Events & Holiday Calendar',
    upcoming: 'Upcoming Published Events',
    ongoing: 'Currently Ongoing Events',
    completed: 'Completed Events Archive',
    drafts: 'Draft Event Proposals',
    approval: 'Event Approval Queue',
    publication: 'Approved Events Awaiting Publication',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-wrap justify-between items-center gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Events & Campus Life</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          <button onClick={() => navigate('/dashboard/chairman/events/create')} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">+ Create Event</button>
        </div>

        {mode === 'overview' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {kpis.map((k) => (
              <button key={k.label} onClick={() => navigate(k.to)} className="text-left bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-4 shadow-2xs">
                <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                <div className="text-2xl font-bold text-slate-900 mt-1.5">{k.value}</div>
              </button>
            ))}
          </div>
        )}

        {mode === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={saveCategory} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Add / Update Event Category</h2>
              <input value={catForm.code} onChange={(e) => setCatForm((p) => ({ ...p, code: e.target.value }))} placeholder="Code (e.g. ROBOTICS)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <input value={catForm.name} onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))} placeholder="Category Name" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <textarea value={catForm.description} onChange={(e) => setCatForm((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Description..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Category</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {refs.categories?.map((ct) => (
                <div key={ct.id} className="p-3 rounded-xl border border-slate-200">
                  <div className="font-bold text-slate-900">{ct.name}</div>
                  <div className="text-[11px] text-slate-500">{ct.code}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'calendar' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              <h2 className="text-sm font-bold text-slate-900">Scheduled Events ({calendar.events?.length || 0})</h2>
              {calendar.events?.map((ev) => (
                <div key={ev.id} className="p-3 rounded-xl border border-slate-200">
                  <div className="font-bold text-slate-900">{ev.event_title}</div>
                  <div className="text-slate-500">{new Date(ev.start_datetime).toLocaleString()} • {ev.venue} • {ev.status}</div>
                </div>
              ))}
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              <h2 className="text-sm font-bold text-slate-900">College Holiday Conflict Reference ({calendar.holidays?.length || 0})</h2>
              {calendar.holidays?.map((h) => (
                <div key={h.id} className="p-3 rounded-xl border border-amber-200 bg-amber-50/40">
                  <div className="font-bold text-amber-900">{h.holiday_name}</div>
                  <div className="text-amber-700">{String(h.start_date).slice(0, 10)} to {String(h.end_date).slice(0, 10)} ({h.holiday_type})</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode !== 'overview' && mode !== 'categories' && mode !== 'calendar' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            {(mode === 'create' || mode === 'all' || mode === 'drafts') && (
              <form onSubmit={submitEvent} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
                <h2 className="text-sm font-bold text-slate-900">Create College Event</h2>
                <input value={form.eventTitle} onChange={(e) => setForm((p) => ({ ...p, eventTitle: e.target.value }))} placeholder="Event Title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
                <div className="grid grid-cols-2 gap-2">
                  <select value={form.categoryId} onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                    {refs.categories?.map((ct) => <option key={ct.id} value={ct.id}>{ct.name}</option>)}
                  </select>
                  <select value={form.venueId} onChange={(e) => setForm((p) => ({ ...p, venueId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                    {refs.venues?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="datetime-local" value={form.startDatetime} onChange={(e) => setForm((p) => ({ ...p, startDatetime: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                  <input type="datetime-local" value={form.endDatetime} onChange={(e) => setForm((p) => ({ ...p, endDatetime: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select value={form.registrationType} onChange={(e) => setForm((p) => ({ ...p, registrationType: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                    <option value="individual">Individual</option>
                    <option value="team">Team Event</option>
                    <option value="both">Both</option>
                  </select>
                  <input type="number" value={form.maxParticipants} onChange={(e) => setForm((p) => ({ ...p, maxParticipants: e.target.value }))} placeholder="Max Participants" className="px-3 py-2 border border-slate-200 rounded-xl" />
                </div>
                <textarea value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Event rules & description..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
                <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save & Submit Event</button>
              </form>
            )}

            <div className={`${(mode === 'create' || mode === 'all' || mode === 'drafts') ? 'lg:col-span-2' : 'lg:col-span-3'} bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3`}>
              {events.map((ev) => (
                <div key={ev.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{ev.event_code || 'EVT'} • {ev.event_title}</div>
                    <div className="text-slate-500">{ev.category_name || ev.event_category} • {ev.venue_name || ev.venue} • {new Date(ev.start_datetime).toLocaleDateString()} • <strong>{ev.status}</strong> ({ev.registration_count ?? 0} reg)</div>
                  </div>
                  <div className="flex gap-1.5">
                    {ev.status === 'pending_approval' && <button onClick={() => reviewEvent(ev.id, 'APPROVE')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve</button>}
                    {ev.status === 'approved' && <button onClick={() => reviewEvent(ev.id, 'PUBLISH')} className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold">Publish</button>}
                  </div>
                </div>
              ))}
              {!events.length && <p className="text-slate-400 py-8 text-center">No events match this view yet.</p>}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
