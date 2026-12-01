import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Calendar as CalIcon, List, Plus, Upload, Trash2, Globe, Archive } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner, FilePickerButton } from '../ChairmanShared';
import { formatDate } from '../../../components/fees/feeUtils';

export const AcademicYearCalendarPage = ({ mode = 'calendar' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [years, setYears] = useState([]);
  const [selectedYearId, setSelectedYearId] = useState('');
  const [branches, setBranches] = useState([]);
  const [sections, setSections] = useState([]);

  // Calendar Filters & View Mode
  const [viewMode, setViewMode] = useState('monthly'); // 'monthly' | 'list'
  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7));
  const [branchFilter, setBranchFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState(
    mode === 'admissions-calendar' ? 'ADMISSION' :
    mode === 'examinations-calendar' ? 'EXAMINATION' :
    mode === 'fee-calendar' ? 'OTHER' : 'ALL'
  );

  const [events, setEvents] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [periods, setPeriods] = useState([]);

  const [showEventForm, setShowEventForm] = useState(false);
  const [eventForm, setEventForm] = useState({
    id: null,
    event_title: '',
    event_description: '',
    event_type: mode === 'admissions-calendar' ? 'ADMISSION' : mode === 'examinations-calendar' ? 'EXAMINATION' : 'ACADEMIC',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    branch_id: '',
    section_id: '',
    visibility: 'all_portals',
    status: 'published',
  });

  const [showHolForm, setShowHolForm] = useState(false);
  const [holForm, setHolForm] = useState({
    id: null,
    holiday_name: '',
    holiday_type: 'National Holiday',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    description: '',
    repeat_annually: false,
    notice_pdf_url: '',
    status: 'published',
  });

  const [showPeriodForm, setShowPeriodForm] = useState(false);
  const [periodForm, setPeriodForm] = useState({
    period_name: '',
    period_code: '',
    period_type: 'term',
    start_date: '2026-06-01',
    end_date: '2026-10-31',
    display_order: 1,
    allow_overlap: false,
  });

  useEffect(() => {
    Promise.allSettled([
      apiClient.get('/academic-years'),
      apiClient.get('/academics/branches'),
      apiClient.get('/academics/sections'),
    ]).then(([yRes, bRes, sRes]) => {
      const yList = yRes.status === 'fulfilled' ? (yRes.value?.data?.items || []) : [];
      setYears(yList);
      const active = yList.find((y) => y.is_current) || yList[0];
      if (active) setSelectedYearId(String(active.id));
      if (bRes.status === 'fulfilled') setBranches(bRes.value?.data || []);
      if (sRes.status === 'fulfilled') setSections(sRes.value?.data || []);
    });
  }, []);

  const loadModeData = useCallback(async () => {
    if (!selectedYearId) return;
    setLoading(true);
    try {
      if (mode === 'holidays') {
        const res = await apiClient.get('/holidays', { params: { academic_year_id: selectedYearId } });
        setHolidays(res?.data || []);
      } else if (mode === 'periods') {
        const res = await apiClient.get(`/academic-years/${selectedYearId}/periods`);
        setPeriods(res?.data || []);
      } else {
        const res = await apiClient.get(`/academic-years/${selectedYearId}/calendar`, {
          params: {
            branchId: branchFilter || undefined,
            eventType: typeFilter !== 'ALL' ? typeFilter : undefined,
          },
        });
        setEvents(res?.data || []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedYearId, mode, branchFilter, typeFilter]);

  useEffect(() => {
    loadModeData();
  }, [loadModeData]);

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...eventForm, academic_year_id: Number(selectedYearId) };
      if (eventForm.id) {
        await apiClient.patch(`/academic-calendar/events/${eventForm.id}`, payload);
        setNotice({ type: 'success', message: 'Calendar event updated.' });
      } else {
        await apiClient.post('/academic-calendar/events', payload);
        setNotice({ type: 'success', message: 'Calendar event created & synced.' });
      }
      setShowEventForm(false);
      await loadModeData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save event.' });
    }
  };

  const handleDeleteEvent = async (id) => {
    await apiClient.delete(`/academic-calendar/events/${id}`);
    setNotice({ type: 'success', message: 'Draft/archived event removed.' });
    await loadModeData();
  };

  const handleSaveHoliday = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...holForm, academic_year_id: Number(selectedYearId) };
      if (holForm.id) {
        await apiClient.patch(`/holidays/${holForm.id}`, payload);
        setNotice({ type: 'success', message: 'Holiday updated.' });
      } else {
        await apiClient.post('/holidays', payload);
        setNotice({ type: 'success', message: `Holiday "${holForm.holiday_name}" published cleanly without altering historical attendance.` });
      }
      setShowHolForm(false);
      await loadModeData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save holiday.' });
    }
  };

  const handleCsvHolidayImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).slice(1).filter(Boolean);
    let imported = 0;
    for (const line of lines) {
      const [name, date, type] = line.split(',').map((s) => s.trim().replace(/^"|"$/g, ''));
      if (!name || !date) continue;
      await apiClient.post('/holidays', {
        academic_year_id: Number(selectedYearId),
        holiday_name: name,
        start_date: date,
        end_date: date,
        holiday_type: type || 'Institutional Holiday',
      }).then(() => { imported++; }).catch(() => {});
    }
    setNotice({ type: 'success', message: `Imported ${imported} holiday row(s) from CSV.` });
    await loadModeData();
    e.target.value = '';
  };

  const handleSavePeriod = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/academic-years/${selectedYearId}/periods`, periodForm);
      setNotice({ type: 'success', message: `Academic period "${periodForm.period_name}" saved.` });
      setShowPeriodForm(false);
      await loadModeData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to add academic period.' });
    }
  };

  const monthDays = useMemo(() => {
    const [y, m] = monthFilter.split('-').map(Number);
    if (!y || !m) return [];
    const totalDays = new Date(y, m, 0).getDate();
    return Array.from({ length: totalDays }, (_, i) => {
      const dayStr = `${monthFilter}-${String(i + 1).padStart(2, '0')}`;
      const dayEvents = events.filter((ev) => ev.start_date?.slice(0, 10) <= dayStr && (ev.end_date || ev.start_date)?.slice(0, 10) >= dayStr);
      return { day: i + 1, date: dayStr, dayEvents };
    });
  }, [monthFilter, events]);

  const yearBar = (
    <select
      value={selectedYearId}
      onChange={(e) => setSelectedYearId(e.target.value)}
      className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
    >
      {years.map((y) => <option key={y.id} value={y.id}>{y.name} {y.is_current ? '(Active)' : ''}</option>)}
    </select>
  );

  // ==================== 1. ACADEMIC PERIODS SUBSECTION ====================
  if (mode === 'periods') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Academic Institution Setup • Academic Periods"
          title="Terms, Semesters & Academic Periods"
          subtitle="Configure sequential or custom term periods for each academic year with automatic overlap validation."
          actions={
            <div className="flex items-center gap-2">
              {yearBar}
              <button type="button" onClick={() => setShowPeriodForm(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                <Plus className="w-4 h-4" /> Add Period
              </button>
            </div>
          }
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        {showPeriodForm && (
          <form onSubmit={handleSavePeriod} className="bg-white rounded-2xl border border-blue-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs items-end">
            <div><label className="font-semibold block mb-1">Period Name *</label><input required placeholder="Term 3 / Summer" value={periodForm.period_name} onChange={(e) => setPeriodForm({ ...periodForm, period_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Type</label><select value={periodForm.period_type} onChange={(e) => setPeriodForm({ ...periodForm, period_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"><option value="term">Term</option><option value="semester">Semester</option><option value="quarter">Quarter</option><option value="custom">Custom</option></select></div>
            <div><label className="font-semibold block mb-1">Start Date *</label><input type="date" required value={periodForm.start_date} onChange={(e) => setPeriodForm({ ...periodForm, start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">End Date *</label><input type="date" required value={periodForm.end_date} onChange={(e) => setPeriodForm({ ...periodForm, end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <label className="flex items-center gap-1.5 pb-2 font-medium"><input type="checkbox" checked={periodForm.allow_overlap} onChange={(e) => setPeriodForm({ ...periodForm, allow_overlap: e.target.checked })} />Allow overlap</label>
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Period</button>
          </form>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Period</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Start Date</th><th className="px-4 py-3">End Date</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Remove</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {periods.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{p.period_name}</td>
                  <td className="px-4 py-3 uppercase text-slate-600">{p.period_type}</td>
                  <td className="px-4 py-3">{formatDate(p.start_date)}</td>
                  <td className="px-4 py-3">{formatDate(p.end_date)}</td>
                  <td className="px-4 py-3 uppercase font-semibold text-blue-700">{p.status}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={async () => { await apiClient.delete(`/academic-periods/${p.id}`); loadModeData(); }} className="text-rose-600 font-semibold"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== 2. HOLIDAY MANAGEMENT SUBSECTION ====================
  if (mode === 'holidays') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Academic Institution Setup • Holidays"
          title="Institutional Holiday Management"
          subtitle="Add, publish, CSV-import, or archive holidays cleanly without retroactively modifying past attendance records."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {yearBar}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-blue-600" /> Import CSV
                <input type="file" accept=".csv" onChange={handleCsvHolidayImport} className="hidden" />
              </label>
              <button type="button" onClick={() => { setHolForm({ id: null, holiday_name: '', holiday_type: 'National Holiday', start_date: new Date().toISOString().slice(0, 10), end_date: new Date().toISOString().slice(0, 10), description: '', repeat_annually: false, notice_pdf_url: '', status: 'published' }); setShowHolForm(true); }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                <Plus className="w-4 h-4" /> Add Holiday
              </button>
            </div>
          }
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        {showHolForm && (
          <form onSubmit={handleSaveHoliday} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div><label className="font-semibold block mb-1">Holiday Name *</label><input required value={holForm.holiday_name} onChange={(e) => setHolForm({ ...holForm, holiday_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Category</label><select value={holForm.holiday_type} onChange={(e) => setHolForm({ ...holForm, holiday_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"><option>National Holiday</option><option>Festival Break</option><option>Academic Vacation</option><option>Emergency / Admin Holiday</option></select></div>
              <div><label className="font-semibold block mb-1">From Date *</label><input type="date" required value={holForm.start_date} onChange={(e) => setHolForm({ ...holForm, start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">To Date *</label><input type="date" required value={holForm.end_date} onChange={(e) => setHolForm({ ...holForm, end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <input placeholder="Description / Circular Notes" value={holForm.description} onChange={(e) => setHolForm({ ...holForm, description: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-slate-200" />
              <label className="inline-flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={holForm.repeat_annually} onChange={(e) => setHolForm({ ...holForm, repeat_annually: e.target.checked })} />Repeat Annually</label>
              <FilePickerButton label={holForm.notice_pdf_url ? 'PDF Attached' : 'Notice PDF'} accept="application/pdf" onFileLoaded={(r) => r?.dataUrl && setHolForm({ ...holForm, notice_pdf_url: r.dataUrl })} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Publish Holiday</button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Holiday Name</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Dates</th><th className="px-4 py-3">Repeat</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {holidays.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No holidays configured for this academic year.</td></tr>
              ) : holidays.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{h.holiday_name}</td>
                  <td className="px-4 py-3 text-slate-600">{h.holiday_type}</td>
                  <td className="px-4 py-3">{formatDate(h.start_date)} → {formatDate(h.end_date)} ({h.total_days}d)</td>
                  <td className="px-4 py-3">{h.repeat_annually ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3 uppercase font-semibold text-emerald-700">{h.status || 'published'}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={async () => { await apiClient.patch(`/holidays/${h.id}`, { status: 'archived', is_active: false }); loadModeData(); }} className="px-2.5 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold">
                      <Archive className="w-3 h-3 inline mr-1" />Archive
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== 3. MONTHLY + LIST ACADEMIC CALENDAR & SPECIALIZED CALENDARS ====================
  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Academic Institution Setup • Calendar Control"
        title={
          mode === 'admissions-calendar' ? 'Admission Calendar Events' :
          mode === 'examinations-calendar' ? 'Examination Calendar Events' :
          mode === 'fee-calendar' ? 'Fee Collection Milestone Calendar' :
          mode === 'events' ? 'Academic Events & Portal Dispatches' :
          'Master Academic Calendar'
        }
        subtitle="Manage monthly schedules, events, exams, and announcements across Student, Parent, and Faculty portals while keeping private admin events hidden."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {yearBar}
            <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden bg-white text-xs font-semibold">
              <button type="button" onClick={() => setViewMode('monthly')} className={`px-3 py-1.5 inline-flex items-center gap-1 ${viewMode === 'monthly' ? 'bg-blue-600 text-white' : 'text-slate-700'}`}><CalIcon className="w-3.5 h-3.5" /> Monthly</button>
              <button type="button" onClick={() => setViewMode('list')} className={`px-3 py-1.5 inline-flex items-center gap-1 ${viewMode === 'list' ? 'bg-blue-600 text-white' : 'text-slate-700'}`}><List className="w-3.5 h-3.5" /> List</button>
            </div>
            <button type="button" onClick={() => setShowEventForm(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
              <Plus className="w-4 h-4" /> Add Event
            </button>
          </div>
        }
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {showEventForm && (
        <form onSubmit={handleSaveEvent} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div><label className="font-semibold block mb-1">Event Title *</label><input required value={eventForm.event_title} onChange={(e) => setEventForm({ ...eventForm, event_title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Event Type</label><select value={eventForm.event_type} onChange={(e) => setEventForm({ ...eventForm, event_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"><option>ACADEMIC</option><option>HOLIDAY</option><option>EXAMINATION</option><option>ADMISSION</option><option>CULTURAL</option><option>SPORTS</option><option>MEETING</option><option>OTHER</option></select></div>
            <div><label className="font-semibold block mb-1">Start Date *</label><input type="date" required value={eventForm.start_date} onChange={(e) => setEventForm({ ...eventForm, start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">End Date *</label><input type="date" required value={eventForm.end_date} onChange={(e) => setEventForm({ ...eventForm, end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div>
              <label className="font-semibold block mb-1">Portal Visibility</label>
              <select value={eventForm.visibility} onChange={(e) => setEventForm({ ...eventForm, visibility: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="all_portals">All Portals (Student/Parent/Faculty)</option>
                <option value="students_parents">Students & Parents Only</option>
                <option value="faculty_only">Faculty Portal Only</option>
                <option value="admin_only">Private Admin Only</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Branch Scope</label>
              <select value={eventForm.branch_id} onChange={(e) => setEventForm({ ...eventForm, branch_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="">All Branches</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2"><label className="font-semibold block mb-1">Description</label><input value={eventForm.event_description} onChange={(e) => setEventForm({ ...eventForm, event_description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowEventForm(false)} className="px-3 py-2 rounded-lg border border-slate-200 text-slate-600">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold"><Globe className="w-3.5 h-3.5 inline mr-1" />Save & Publish</button>
          </div>
        </form>
      )}

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center gap-3 text-xs">
        <input type="month" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200" />
        <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="">All Branches ({branches.length})</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="ALL">All Event Types</option>
          <option value="ACADEMIC">ACADEMIC</option><option value="HOLIDAY">HOLIDAY</option><option value="EXAMINATION">EXAMINATION</option><option value="ADMISSION">ADMISSION</option><option value="CULTURAL">CULTURAL</option><option value="SPORTS">SPORTS</option><option value="OTHER">OTHER</option>
        </select>
        <span className="text-slate-500 ml-auto">{sections.length} Active Sections Linked</span>
      </div>

      {viewMode === 'monthly' ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {monthDays.map((d) => (
              <div key={d.date} className="min-h-[84px] p-2 rounded-xl border border-slate-200 bg-slate-50/40 flex flex-col justify-between">
                <span className="text-[11px] font-bold text-slate-600">{d.day}</span>
                <div className="space-y-1 mt-1">
                  {d.dayEvents.map((ev) => (
                    <div key={ev.id} className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-800 border border-blue-200 truncate" title={ev.event_title}>
                      {ev.event_title}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Event</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Dates</th><th className="px-4 py-3">Visibility</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Loading calendar events...</td></tr>
              ) : events.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No events matching current filters.</td></tr>
              ) : events.map((ev) => (
                <tr key={ev.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{ev.event_title}</td>
                  <td className="px-4 py-3 uppercase text-blue-700 font-semibold">{ev.event_type}</td>
                  <td className="px-4 py-3">{formatDate(ev.start_date)} → {formatDate(ev.end_date)}</td>
                  <td className="px-4 py-3 text-slate-500">{ev.visibility}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => handleDeleteEvent(ev.id)} className="text-rose-600 font-semibold"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AcademicYearCalendarPage;
