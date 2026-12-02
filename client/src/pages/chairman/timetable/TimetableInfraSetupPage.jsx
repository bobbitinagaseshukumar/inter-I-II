import React, { useState, useEffect, useCallback } from 'react';
import { Clock, Calendar, Building, DoorOpen, Plus, AlertTriangle } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function TimetableInfraSetupPage({ mode = 'periods' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], configs: [], classrooms: [] });
  const [periods, setPeriods] = useState([]);
  const [calendar, setCalendar] = useState({ workingSettings: {}, events: [] });
  const [classrooms, setClassrooms] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [searchRoom, setSearchRoom] = useState('');
  const [filterType, setFilterType] = useState('');
  const [loading, setLoading] = useState(true);

  const [pForm, setPForm] = useState({ timetableConfigId: '', periodNumber: 1, periodName: '', startTime: '09:00', endTime: '09:50', periodType: 'lecture', sessionMode: 'regular', isBreak: false });
  const [hForm, setHForm] = useState({ holidayName: '', startDate: '', endDate: '', dayCategory: 'Public Holiday', academicYearId: '', description: '', suspendNormalTimetable: true, isHalfDay: false });
  const [cForm, setCForm] = useState({ roomNumber: '', classroomName: '', building: 'Main Block', floor: '1st Floor', roomType: 'Regular Classroom', capacity: 60, facilities: 'Projector, Whiteboard', maintenanceStatus: 'available', maintenanceReason: '' });
  const [aForm, setAForm] = useState({ timetableConfigId: '', classroomId: '', sectionId: '', dayOfWeek: 1, periodId: '', purpose: 'Primary Class Room' });
  const [wForm, setWForm] = useState({
    academicYearId: '', openingTime: '08:30', closingTime: '16:00',
    workingDays: [1, 2, 3, 4, 5, 6], periodsPerDay: 8, periodDurationMins: 45,
    shortBreakDurationMins: 15, lunchBreakDurationMins: 45, afternoonBreakDurationMins: 10,
    assemblyDurationMins: 15, practicalDurationMins: 90, saturdayMode: 'REGULAR',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const rRes = await apiClient.get('/timetables/v2/reference-options');
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      if (!pForm.timetableConfigId && rData.configs?.[0]?.id) {
        setPForm((p) => ({ ...p, timetableConfigId: rData.configs[0].id }));
        setAForm((p) => ({ ...p, timetableConfigId: rData.configs[0].id }));
      }
      if (mode === 'periods' || mode === 'breaks' || mode === 'room-allocation') {
        const res = await apiClient.get('/timetables/v2/periods');
        setPeriods(res.data?.data || res.data || []);
      }
      if (mode === 'holidays' || mode === 'working-timings' || mode === 'saturday-special') {
        const res = await apiClient.get('/timetables/v2/calendar');
        const calData = res.data?.data || res.data || { workingSettings: {}, events: [] };
        setCalendar(calData);
        if (calData.workingSettings && Object.keys(calData.workingSettings).length) {
          const ws = calData.workingSettings;
          setWForm({
            academicYearId: ws.academic_year_id || '',
            openingTime: String(ws.opening_time || '08:30').slice(0, 5),
            closingTime: String(ws.closing_time || '16:00').slice(0, 5),
            workingDays: Array.isArray(ws.working_days) ? ws.working_days : [1, 2, 3, 4, 5, 6],
            periodsPerDay: ws.periods_per_day || 8,
            periodDurationMins: ws.period_duration_mins || 45,
            shortBreakDurationMins: ws.short_break_duration_mins ?? 15,
            lunchBreakDurationMins: ws.lunch_break_duration_mins ?? 45,
            afternoonBreakDurationMins: ws.afternoon_break_duration_mins ?? 10,
            assemblyDurationMins: ws.assembly_duration_mins ?? 15,
            practicalDurationMins: ws.practical_duration_mins ?? 90,
            saturdayMode: ws.saturday_mode || 'REGULAR',
          });
        }
      }
      if (mode === 'classrooms' || mode === 'room-allocation') {
        const res = await apiClient.get('/timetables/v2/classrooms', { params: { search: searchRoom || undefined, roomType: filterType || undefined } });
        setClassrooms(res.data?.data || res.data || []);
      }
      if (mode === 'room-allocation') {
        const res = await apiClient.get('/timetables/v2/room-allocations');
        setAllocations(res.data?.data || res.data || []);
      }
    } catch {
      toast.error('Failed to load infrastructure data');
    } finally {
      setLoading(false);
    }
  }, [mode, searchRoom, filterType]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitPeriod = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/timetables/v2/periods', pForm, { headers: { 'Idempotency-Key': `prd-${Date.now()}` } });
      if (res.data?.data?.requiresConfirmation) {
        toast.error(res.data.data.message);
        return;
      }
      toast.success('Period saved cleanly without time overlap');
      setPForm((p) => ({ ...p, periodNumber: Number(p.periodNumber) + 1, periodName: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Period overlaps with existing slot');
    }
  };

  const submitHoliday = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/timetables/v2/holidays', { ...hForm, academicYearId: hForm.academicYearId ? Number(hForm.academicYearId) : null }, { headers: { 'Idempotency-Key': `hol-${Date.now()}` } });
      toast.success('Calendar event published');
      setHForm({ holidayName: '', startDate: '', endDate: '', dayCategory: 'Public Holiday', academicYearId: '', description: '', suspendNormalTimetable: true, isHalfDay: false });
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save calendar event');
    }
  };

  const submitClassroom = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/timetables/v2/classrooms', cForm, { headers: { 'Idempotency-Key': `cls-${Date.now()}` } });
      toast.success('Classroom created');
      setCForm({ roomNumber: '', classroomName: '', building: 'Main Block', floor: '1st Floor', roomType: 'Regular Classroom', capacity: 60, facilities: '' });
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save classroom');
    }
  };

  const toggleClassroom = async (room) => {
    try {
      await apiClient.put(`/timetables/v2/classrooms/${room.id}`, {
        roomNumber: room.room_number,
        classroomName: room.classroom_name,
        building: room.building,
        floor: room.floor,
        roomType: room.room_type || 'Regular Classroom',
        capacity: room.capacity || 60,
        isActive: !room.is_active,
      });
      toast.success(`Classroom ${room.is_active ? 'deactivated' : 'activated'}`);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Cannot deactivate classroom with active timetable assignments');
    }
  };

  const submitAllocation = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/timetables/v2/room-allocations', aForm, { headers: { 'Idempotency-Key': `alloc-${Date.now()}` } });
      toast.success('Room allocated without clash');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Room allocation conflict detected');
    }
  };

  const submitWorkingSettings = async (e) => {
    e.preventDefault();
    try {
      const allDays = [1, 2, 3, 4, 5, 6, 7];
      const weeklyHolidays = allDays.filter((d) => !wForm.workingDays.includes(d));
      await apiClient.put('/timetables/v2/working-settings', {
        ...wForm,
        academicYearId: wForm.academicYearId ? Number(wForm.academicYearId) : null,
        weeklyHolidays,
      });
      toast.success('Working days and timing rules saved cleanly');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save working rules');
    }
  };

  const toggleDayInWorking = (dayNum) => {
    setWForm((p) => {
      const has = p.workingDays.includes(dayNum);
      const next = has ? p.workingDays.filter((d) => d !== dayNum) : [...p.workingDays, dayNum].sort();
      return { ...p, workingDays: next.length ? next : [1] };
    });
  };

  const titles = {
    periods: 'Period Structure & Bell Schedule Management',
    breaks: 'Short Break, Lunch & Assembly Timing Rules',
    'working-timings': 'Institutional Working Days & Daily Opening/Closing Timings',
    'saturday-special': 'Saturday Modes, Half-Day & Special Schedules',
    holidays: 'Working Days, College Holidays & Special Schedules',
    classrooms: 'Classroom, Laboratory & Venue Registry',
    'room-allocation': 'Classroom & Lab Period Allocation Manager',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Timetable Infrastructure</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {(mode === 'periods' || mode === 'breaks') && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitPeriod} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Configure Period / Break</h2>
              <select value={pForm.timetableConfigId} onChange={(e) => setPForm((p) => ({ ...p, timetableConfigId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl">
                {refs.configs?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={1} max={20} value={pForm.periodNumber} onChange={(e) => setPForm((p) => ({ ...p, periodNumber: Number(e.target.value) }))} placeholder="Period #" className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
                <input value={pForm.periodName} onChange={(e) => setPForm((p) => ({ ...p, periodName: e.target.value }))} placeholder="Name (e.g. Period 1)" className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={pForm.startTime} onChange={(e) => setPForm((p) => ({ ...p, startTime: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
                <input type="time" value={pForm.endTime} onChange={(e) => setPForm((p) => ({ ...p, endTime: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={pForm.periodType} onChange={(e) => setPForm((p) => ({ ...p, periodType: e.target.value, isBreak: e.target.value === 'break' || e.target.value === 'lunch' }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value="lecture">Lecture</option>
                  <option value="practical">Practical / Lab</option>
                  <option value="break">Short Break</option>
                  <option value="lunch">Lunch Break</option>
                  <option value="special">Special Period</option>
                  <option value="study">Study Hour</option>
                </select>
                <select value={pForm.sessionMode} onChange={(e) => setPForm((p) => ({ ...p, sessionMode: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value="regular">Regular</option>
                  <option value="morning">Morning Session</option>
                  <option value="afternoon">Afternoon Session</option>
                  <option value="saturday">Saturday Schedule</option>
                </select>
              </div>
              <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white">Save Period Slot</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Duration</th>
                    <th className="py-2">Type</th>
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p) => (
                    <tr key={p.id} className={`border-b border-slate-100 ${p.is_break ? 'bg-amber-50/40' : ''}`}>
                      <td className="py-2 pr-3 font-bold">{p.period_number}</td>
                      <td className="py-2 pr-3 font-semibold">{p.period_name}</td>
                      <td className="py-2 pr-3">{String(p.start_time || '').slice(0, 5)} – {String(p.end_time || '').slice(0, 5)}</td>
                      <td className="py-2 pr-3">{p.duration_minutes || 45} mins</td>
                      <td className="py-2 uppercase text-[10px] font-bold">{p.period_type}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(mode === 'working-timings' || mode === 'saturday-special') && (
          <form onSubmit={submitWorkingSettings} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-5 max-w-3xl text-xs">
            <h2 className="text-sm font-bold text-slate-900">Working Days, College Hours & Saturday Schedule Rules</h2>
            <div>
              <label className="font-semibold text-slate-700 block mb-2">Active Working Days</label>
              <div className="flex flex-wrap gap-2">
                {[{ id: 1, l: 'Mon' }, { id: 2, l: 'Tue' }, { id: 3, l: 'Wed' }, { id: 4, l: 'Thu' }, { id: 5, l: 'Fri' }, { id: 6, l: 'Sat' }, { id: 7, l: 'Sun' }].map((d) => (
                  <button type="button" key={d.id} onClick={() => toggleDayInWorking(d.id)} className={`px-3 py-1.5 rounded-lg font-semibold ${wForm.workingDays.includes(d.id) ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {d.l}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div><label className="font-semibold text-slate-600">Opening Time</label><input type="time" value={wForm.openingTime} onChange={(e) => setWForm((p) => ({ ...p, openingTime: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" required /></div>
              <div><label className="font-semibold text-slate-600">Closing Time</label><input type="time" value={wForm.closingTime} onChange={(e) => setWForm((p) => ({ ...p, closingTime: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" required /></div>
              <div><label className="font-semibold text-slate-600">Periods / Day</label><input type="number" min={1} max={16} value={wForm.periodsPerDay} onChange={(e) => setWForm((p) => ({ ...p, periodsPerDay: Number(e.target.value) }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
              <div><label className="font-semibold text-slate-600">Period (mins)</label><input type="number" min={15} max={180} value={wForm.periodDurationMins} onChange={(e) => setWForm((p) => ({ ...p, periodDurationMins: Number(e.target.value) }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
              <div><label className="font-semibold text-slate-600">Short Break (m)</label><input type="number" min={0} max={90} value={wForm.shortBreakDurationMins} onChange={(e) => setWForm((p) => ({ ...p, shortBreakDurationMins: Number(e.target.value) }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
              <div><label className="font-semibold text-slate-600">Lunch Break (m)</label><input type="number" min={0} max={120} value={wForm.lunchBreakDurationMins} onChange={(e) => setWForm((p) => ({ ...p, lunchBreakDurationMins: Number(e.target.value) }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
              <div><label className="font-semibold text-slate-600">Practical Lab (m)</label><input type="number" min={30} max={240} value={wForm.practicalDurationMins} onChange={(e) => setWForm((p) => ({ ...p, practicalDurationMins: Number(e.target.value) }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
              <div>
                <label className="font-semibold text-slate-600">Saturday Mode</label>
                <select value={wForm.saturdayMode} onChange={(e) => setWForm((p) => ({ ...p, saturdayMode: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl">
                  <option value="REGULAR">Regular Schedule</option>
                  <option value="HALF_DAY">Half Day Schedule</option>
                  <option value="ALTERNATE">Alternate Saturdays</option>
                  <option value="HOLIDAY">Weekly Off</option>
                </select>
              </div>
            </div>
            <button type="submit" className="px-5 py-2.5 font-semibold rounded-xl bg-blue-600 text-white">Save Working Days & Timing Rules</button>
          </form>
        )}

        {mode === 'holidays' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitHoliday} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Add Holiday / Special Calendar Day</h2>
              <input value={hForm.holidayName} onChange={(e) => setHForm((p) => ({ ...p, holidayName: e.target.value }))} placeholder="Event Name" className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={hForm.startDate} onChange={(e) => setHForm((p) => ({ ...p, startDate: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
                <input type="date" value={hForm.endDate} onChange={(e) => setHForm((p) => ({ ...p, endDate: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              </div>
              <select value={hForm.dayCategory} onChange={(e) => setHForm((p) => ({ ...p, dayCategory: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl">
                <option value="Public Holiday">Public Holiday</option>
                <option value="College Holiday">College Holiday</option>
                <option value="Exam Day">Examination Day</option>
                <option value="Special Working Day">Special Working Day</option>
                <option value="Half Day">Half-Day Schedule</option>
                <option value="Vacation">Vacation Period</option>
              </select>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={hForm.suspendNormalTimetable} onChange={(e) => setHForm((p) => ({ ...p, suspendNormalTimetable: e.target.checked }))} />
                Suspend regular class timetable on these dates (preserves records)
              </label>
              <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 text-white">Publish Calendar Event</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <h2 className="text-sm font-bold text-slate-900 mb-3">College Holidays & Schedule Exceptions</h2>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Event</th>
                    <th className="py-2 pr-3">Dates</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2">Classes Suspended?</th>
                  </tr>
                </thead>
                <tbody>
                  {(calendar.events || []).map((ev) => (
                    <tr key={ev.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{ev.holiday_name}</td>
                      <td className="py-2.5 pr-3">{String(ev.start_date || '').slice(0, 10)} → {String(ev.end_date || '').slice(0, 10)}</td>
                      <td className="py-2.5 pr-3">{ev.day_category || ev.holiday_type}</td>
                      <td className="py-2.5">{ev.suspend_normal_timetable ? 'Yes (Holiday)' : 'Running'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'classrooms' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitClassroom} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Add Classroom / Lab Venue</h2>
              <div className="grid grid-cols-2 gap-2">
                <input value={cForm.roomNumber} onChange={(e) => setCForm((p) => ({ ...p, roomNumber: e.target.value }))} placeholder="Room No (e.g. R-204)" className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
                <input value={cForm.classroomName} onChange={(e) => setCForm((p) => ({ ...p, classroomName: e.target.value }))} placeholder="Display Name" className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={cForm.building} onChange={(e) => setCForm((p) => ({ ...p, building: e.target.value }))} placeholder="Building" className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
                <input value={cForm.floor} onChange={(e) => setCForm((p) => ({ ...p, floor: e.target.value }))} placeholder="Floor" className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={cForm.roomType} onChange={(e) => setCForm((p) => ({ ...p, roomType: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value="Regular Classroom">Regular Classroom</option>
                  <option value="Laboratory">Laboratory</option>
                  <option value="Computer Lab">Computer Lab</option>
                  <option value="Seminar Hall">Seminar Hall</option>
                  <option value="Library">Library</option>
                </select>
                <input type="number" min={5} value={cForm.capacity} onChange={(e) => setCForm((p) => ({ ...p, capacity: Number(e.target.value) }))} placeholder="Capacity" className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
              </div>
              <input value={cForm.facilities} onChange={(e) => setCForm((p) => ({ ...p, facilities: e.target.value }))} placeholder="Facilities (Projector, AC, Bench)" className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 text-white">Save Venue</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 overflow-x-auto">
              <div className="flex flex-wrap gap-2">
                <input value={searchRoom} onChange={(e) => setSearchRoom(e.target.value)} placeholder="Search room/building..." className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl" />
                <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl">
                  <option value="">All Room Types</option>
                  <option value="Regular Classroom">Regular Classroom</option>
                  <option value="Laboratory">Laboratory</option>
                  <option value="Computer Lab">Computer Lab</option>
                  <option value="Seminar Hall">Seminar Hall</option>
                </select>
              </div>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Room</th>
                    <th className="py-2 pr-3">Location</th>
                    <th className="py-2 pr-3">Type / Cap</th>
                    <th className="py-2 pr-3">Assigned Periods</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {classrooms.map((c) => (
                    <tr key={c.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-bold">{c.room_number} {c.classroom_name ? `(${c.classroom_name})` : ''}</td>
                      <td className="py-2 pr-3">{c.building || '—'} • {c.floor || '—'}</td>
                      <td className="py-2 pr-3">{c.room_type} ({c.capacity})</td>
                      <td className="py-2 pr-3">{c.assigned_periods_count || 0}</td>
                      <td className="py-2">
                        <button onClick={() => toggleClassroom(c)} className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${c.is_active ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {c.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'room-allocation' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitAllocation} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Allocate Classroom to Section Period</h2>
              <select value={aForm.timetableConfigId} onChange={(e) => setAForm((p) => ({ ...p, timetableConfigId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                {refs.configs?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={aForm.classroomId} onChange={(e) => setAForm((p) => ({ ...p, classroomId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">Select Classroom</option>
                {classrooms.filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{c.room_number} — {c.room_type} (Cap {c.capacity})</option>)}
              </select>
              <select value={aForm.sectionId} onChange={(e) => setAForm((p) => ({ ...p, sectionId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">Select Section</option>
                {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select value={aForm.dayOfWeek} onChange={(e) => setAForm((p) => ({ ...p, dayOfWeek: Number(e.target.value) }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value={1}>Monday</option><option value={2}>Tuesday</option><option value={3}>Wednesday</option>
                  <option value={4}>Thursday</option><option value={5}>Friday</option><option value={6}>Saturday</option>
                </select>
                <select value={aForm.periodId} onChange={(e) => setAForm((p) => ({ ...p, periodId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                  <option value="">Select Period</option>
                  {periods.filter((p) => !p.is_break).map((p) => <option key={p.id} value={p.id}>{p.period_name}</option>)}
                </select>
              </div>
              <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 text-white">Reserve & Validate</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Active Room Reservations</h2>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Room</th>
                    <th className="py-2 pr-3">Section</th>
                    <th className="py-2 pr-3">Day & Period</th>
                    <th className="py-2">Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  {allocations.map((a) => (
                    <tr key={a.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-bold">{a.room_number} ({a.room_type})</td>
                      <td className="py-2 pr-3">{a.section_code || a.section_id}</td>
                      <td className="py-2 pr-3">Day {a.day_of_week} • {a.period_name}</td>
                      <td className="py-2">{a.purpose}</td>
                    </tr>
                  ))}
                  {!allocations.length && <tr><td colSpan={4} className="py-6 text-center text-slate-400">No explicit room reservations yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
