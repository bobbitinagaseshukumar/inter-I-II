import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { FlaskConical, Wrench, Clock, Users, Search, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const DAYS = [
  { id: 1, label: 'Monday' }, { id: 2, label: 'Tuesday' }, { id: 3, label: 'Wednesday' },
  { id: 4, label: 'Thursday' }, { id: 5, label: 'Friday' }, { id: 6, label: 'Saturday' },
];

export default function TimetableResourcesAvailPage({ mode = 'labs' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ branches: [], faculty: [], classrooms: [], labs: [], periods: [] });
  const [labs, setLabs] = useState([]);
  const [facAvail, setFacAvail] = useState([]);
  const [roomAvail, setRoomAvail] = useState([]);
  const [workloadRows, setWorkloadRows] = useState([]);
  const [freeEntries, setFreeEntries] = useState([]);
  const [finderFilter, setFinderFilter] = useState({ dayOfWeek: 1, periodNumber: 1 });
  const [loading, setLoading] = useState(true);

  const [labForm, setLabForm] = useState({
    name: '', code: '', branchId: '', capacity: 30, location: 'Science Block',
    equipmentDetails: '', maintenanceStatus: 'available', maintenanceReason: '',
  });
  const [faForm, setFaForm] = useState({
    facultyId: '', dayOfWeek: 1, startTime: '09:00', endTime: '11:00',
    availabilityStatus: 'unavailable', ruleType: 'unavailable', reason: '',
  });
  const [raForm, setRaForm] = useState({
    classroomId: '', labId: '', dayOfWeek: 1, startTime: '09:00', endTime: '12:00',
    availabilityStatus: 'maintenance', reason: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const rRes = await apiClient.get('/timetables/v2/reference-options');
      const rData = rRes.data?.data || rRes.data || {};
      const [pRes] = await Promise.all([apiClient.get('/timetables/v2/periods')]);
      setRefs({ ...rData, periods: pRes.data?.data || [] });

      if (mode === 'labs') {
        const lRes = await apiClient.get('/timetables/v2/labs');
        setLabs(lRes.data?.data || []);
      } else if (mode === 'faculty-availability') {
        const fRes = await apiClient.get('/timetables/v2/faculty-availability');
        setFacAvail(fRes.data?.data || []);
      } else if (mode === 'room-availability') {
        const [raRes, lRes] = await Promise.all([
          apiClient.get('/timetables/v2/room-availability'),
          apiClient.get('/timetables/v2/labs'),
        ]);
        setRoomAvail(raRes.data?.data || []);
        setLabs(lRes.data?.data || []);
      } else if (mode === 'faculty-workload') {
        const wRes = await apiClient.get('/timetables/v2/reports', { params: { type: 'faculty_workload' } });
        setWorkloadRows(wRes.data?.data || []);
      } else if (mode === 'free-finder') {
        const [eRes, lRes] = await Promise.all([
          apiClient.get('/timetables/v2/entries'),
          apiClient.get('/timetables/v2/labs'),
        ]);
        setFreeEntries(eRes.data?.data || []);
        setLabs(lRes.data?.data || []);
      }
    } catch {
      toast.error('Failed to load timetable resources');
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitLab = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/timetables/v2/labs', {
        ...labForm,
        branchId: labForm.branchId ? Number(labForm.branchId) : null,
      }, { headers: { 'Idempotency-Key': `lab-${Date.now()}` } });
      toast.success('Laboratory saved cleanly');
      setLabForm({ name: '', code: '', branchId: '', capacity: 30, location: 'Science Block', equipmentDetails: '', maintenanceStatus: 'available', maintenanceReason: '' });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save laboratory');
    }
  };

  const toggleLabMaintenance = async (lab) => {
    const nextStatus = lab.maintenance_status === 'maintenance' ? 'available' : 'maintenance';
    try {
      await apiClient.put(`/timetables/v2/labs/${lab.id}`, {
        name: lab.name,
        code: lab.code,
        branchId: lab.branch_id || null,
        capacity: lab.capacity || 30,
        location: lab.location || null,
        maintenanceStatus: nextStatus,
        maintenanceReason: nextStatus === 'maintenance' ? 'Scheduled lab equipment calibration' : null,
        isActive: lab.is_active !== false,
      });
      toast.success(`Lab marked ${nextStatus}`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update lab status');
    }
  };

  const submitFacAvail = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/timetables/v2/faculty-availability', faForm);
      toast.success('Faculty availability rule saved');
      setFaForm((p) => ({ ...p, reason: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save faculty availability');
    }
  };

  const deleteFacAvail = async (id) => {
    try {
      await apiClient.delete(`/timetables/v2/faculty-availability/${id}`);
      toast.success('Rule removed');
      loadData();
    } catch {
      toast.error('Failed to remove rule');
    }
  };

  const submitRoomAvail = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/timetables/v2/room-availability', {
        ...raForm,
        classroomId: raForm.classroomId ? Number(raForm.classroomId) : null,
        labId: raForm.labId ? Number(raForm.labId) : null,
      });
      toast.success('Room/Lab schedule block saved');
      setRaForm((p) => ({ ...p, reason: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save room block');
    }
  };

  const deleteRoomAvail = async (id) => {
    try {
      await apiClient.delete(`/timetables/v2/room-availability/${id}`);
      toast.success('Block removed');
      loadData();
    } catch {
      toast.error('Failed to remove block');
    }
  };

  const freeResults = useMemo(() => {
    const busyFac = new Set();
    const busyRooms = new Set();
    const busyLabs = new Set();
    for (const e of freeEntries) {
      if (Number(e.day_of_week) === Number(finderFilter.dayOfWeek) && Number(e.period_number) === Number(finderFilter.periodNumber)) {
        if (e.faculty_id) busyFac.add(e.faculty_id);
        if (e.classroom_id) busyRooms.add(e.classroom_id);
        if (e.lab_id) busyLabs.add(e.lab_id);
      }
    }
    return {
      faculty: (refs.faculty || []).filter((f) => !busyFac.has(f.id)),
      classrooms: (refs.classrooms || []).filter((c) => !busyRooms.has(c.id) && c.maintenance_status !== 'maintenance'),
      labs: labs.filter((l) => !busyLabs.has(l.id) && l.maintenance_status !== 'maintenance'),
    };
  }, [freeEntries, refs, labs, finderFilter]);

  const titles = {
    labs: 'Laboratory Management & Maintenance Control',
    'room-availability': 'Room & Lab Maintenance / Block Schedule',
    'faculty-availability': 'Faculty Availability & Scheduling Restrictions',
    'faculty-workload': 'Faculty Weekly & Daily Workload Distribution',
    'free-finder': 'Real-Time Free Rooms, Labs & Free Faculty Finder',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Timetable Resources & Availability</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {loading && <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">Loading timetable resources...</div>}

        {!loading && mode === 'labs' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitLab} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><FlaskConical className="w-4 h-4 text-blue-600" /> Register Laboratory</h2>
              <input value={labForm.name} onChange={(e) => setLabForm((p) => ({ ...p, name: e.target.value }))} placeholder="Lab Name (e.g. Physics Lab 1)" className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <input value={labForm.code} onChange={(e) => setLabForm((p) => ({ ...p, code: e.target.value }))} placeholder="Code (PHY-LAB-1)" className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
                <input type="number" min={5} value={labForm.capacity} onChange={(e) => setLabForm((p) => ({ ...p, capacity: Number(e.target.value) }))} placeholder="Batch Cap" className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
              </div>
              <select value={labForm.branchId} onChange={(e) => setLabForm((p) => ({ ...p, branchId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl">
                <option value="">Shared / Multi-Branch</option>
                {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
              <input value={labForm.location} onChange={(e) => setLabForm((p) => ({ ...p, location: e.target.value }))} placeholder="Building / Floor" className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" />
              <select value={labForm.maintenanceStatus} onChange={(e) => setLabForm((p) => ({ ...p, maintenanceStatus: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl">
                <option value="available">Available</option>
                <option value="maintenance">Under Maintenance (Blocks Booking)</option>
                <option value="reserved">Reserved</option>
              </select>
              <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 text-white">Save Laboratory</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Code & Name</th>
                    <th className="py-2 pr-3">Branch / Cap</th>
                    <th className="py-2 pr-3">Scheduled</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Control</th>
                  </tr>
                </thead>
                <tbody>
                  {labs.map((l) => (
                    <tr key={l.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-bold text-slate-900">{l.code} — {l.name}</td>
                      <td className="py-2.5 pr-3">{l.branch_code || 'ALL'} • Cap {l.capacity}</td>
                      <td className="py-2.5 pr-3">{l.assigned_periods_count || 0} periods</td>
                      <td className="py-2.5 pr-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${l.maintenance_status === 'maintenance' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {l.maintenance_status || 'available'}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <button onClick={() => toggleLabMaintenance(l)} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold text-[11px]">
                          {l.maintenance_status === 'maintenance' ? 'Mark Available' : 'Mark Maintenance'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!labs.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No laboratories registered yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && mode === 'faculty-availability' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitFacAvail} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Set Faculty Unavailable / Preferred Window</h2>
              <select value={faForm.facultyId} onChange={(e) => setFaForm((p) => ({ ...p, facultyId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">Select Faculty Member</option>
                {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select value={faForm.dayOfWeek} onChange={(e) => setFaForm((p) => ({ ...p, dayOfWeek: Number(e.target.value) }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  {DAYS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                </select>
                <select value={faForm.availabilityStatus} onChange={(e) => setFaForm((p) => ({ ...p, availabilityStatus: e.target.value, ruleType: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value="unavailable">Unavailable (Block Slot)</option>
                  <option value="preferred">Preferred Slot</option>
                  <option value="available">Available Override</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={faForm.startTime} onChange={(e) => setFaForm((p) => ({ ...p, startTime: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
                <input type="time" value={faForm.endTime} onChange={(e) => setFaForm((p) => ({ ...p, endTime: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              </div>
              <input value={faForm.reason} onChange={(e) => setFaForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Reason (e.g. Visiting Lecturer / Exam Duty)" className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 text-white">Save Availability Rule</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Faculty</th>
                    <th className="py-2 pr-3">Day & Time</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Reason</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {facAvail.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-semibold">{r.faculty_name}</td>
                      <td className="py-2 pr-3">Day {r.day_of_week} • {String(r.start_time || '').slice(0, 5)}–{String(r.end_time || '').slice(0, 5)}</td>
                      <td className="py-2 pr-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${r.availability_status === 'unavailable' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {r.availability_status}
                        </span>
                      </td>
                      <td className="py-2 pr-3">{r.reason || '—'}</td>
                      <td className="py-2"><button onClick={() => deleteFacAvail(r.id)} className="text-rose-600 hover:text-rose-800"><Trash2 className="w-3.5 h-3.5" /></button></td>
                    </tr>
                  ))}
                  {!facAvail.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No faculty availability rules set.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && mode === 'room-availability' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitRoomAvail} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Wrench className="w-4 h-4 text-amber-600" /> Block Classroom or Lab Window</h2>
              <select value={raForm.classroomId} onChange={(e) => setRaForm((p) => ({ ...p, classroomId: e.target.value, labId: '' }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl">
                <option value="">-- Select Classroom (optional) --</option>
                {refs.classrooms?.map((c) => <option key={c.id} value={c.id}>{c.room_number} ({c.room_type})</option>)}
              </select>
              <select value={raForm.labId} onChange={(e) => setRaForm((p) => ({ ...p, labId: e.target.value, classroomId: '' }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl">
                <option value="">-- Or Select Laboratory --</option>
                {labs.map((l) => <option key={l.id} value={l.id}>{l.code} — {l.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select value={raForm.dayOfWeek} onChange={(e) => setRaForm((p) => ({ ...p, dayOfWeek: Number(e.target.value) }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  {DAYS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                </select>
                <select value={raForm.availabilityStatus} onChange={(e) => setRaForm((p) => ({ ...p, availabilityStatus: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value="maintenance">Maintenance</option>
                  <option value="unavailable">Unavailable</option>
                  <option value="reserved">Event Reserved</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={raForm.startTime} onChange={(e) => setRaForm((p) => ({ ...p, startTime: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
                <input type="time" value={raForm.endTime} onChange={(e) => setRaForm((p) => ({ ...p, endTime: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              </div>
              <input value={raForm.reason} onChange={(e) => setRaForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Maintenance / reservation note" className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 text-white">Block Room Slot</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Venue</th>
                    <th className="py-2 pr-3">Day & Hours</th>
                    <th className="py-2 pr-3">State</th>
                    <th className="py-2 pr-3">Reason</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {roomAvail.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-semibold">{r.room_number ? `Room ${r.room_number}` : `Lab ${r.lab_name}`}</td>
                      <td className="py-2 pr-3">Day {r.day_of_week} • {String(r.start_time || '').slice(0, 5)}–{String(r.end_time || '').slice(0, 5)}</td>
                      <td className="py-2 pr-3"><span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-semibold">{r.availability_status}</span></td>
                      <td className="py-2 pr-3">{r.reason || '—'}</td>
                      <td className="py-2"><button onClick={() => deleteRoomAvail(r.id)} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button></td>
                    </tr>
                  ))}
                  {!roomAvail.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No temporary room maintenance blocks active.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && mode === 'faculty-workload' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Faculty</th>
                  <th className="py-2 pr-3">Designation</th>
                  <th className="py-2 pr-3">Scheduled / Max Weekly</th>
                  <th className="py-2 pr-3">Free Periods</th>
                  <th className="py-2">Load Meter</th>
                </tr>
              </thead>
              <tbody>
                {workloadRows.map((w) => {
                  const max = Number(w.max_weekly_periods || 24);
                  const sched = Number(w.scheduled_periods || 0);
                  const pct = Math.min(100, Math.round((sched / Math.max(1, max)) * 100));
                  return (
                    <tr key={w.employee_code} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-bold text-slate-900">{w.faculty_name} <span className="text-slate-400 font-normal">({w.employee_code})</span></td>
                      <td className="py-2.5 pr-3">{w.designation || 'Lecturer'}</td>
                      <td className="py-2.5 pr-3 font-semibold">{sched} / {max}</td>
                      <td className="py-2.5 pr-3 font-semibold text-emerald-700">{w.free_periods}</td>
                      <td className="py-2.5 w-44">
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${sched > max ? 'bg-rose-600' : pct > 85 ? 'bg-amber-500' : 'bg-blue-600'}`} style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && mode === 'free-finder' && (
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap gap-3 items-center shadow-2xs">
              <Search className="w-4 h-4 text-blue-600" />
              <select value={finderFilter.dayOfWeek} onChange={(e) => setFinderFilter((p) => ({ ...p, dayOfWeek: Number(e.target.value) }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                {DAYS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
              <select value={finderFilter.periodNumber} onChange={(e) => setFinderFilter((p) => ({ ...p, periodNumber: Number(e.target.value) }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                {(refs.periods?.length ? refs.periods : [{ period_number: 1, period_name: 'Period 1' }, { period_number: 2, period_name: 'Period 2' }, { period_number: 3, period_name: 'Period 3' }]).filter((p) => !p.is_break).map((p) => (
                  <option key={p.id || p.period_number} value={p.period_number}>{p.period_name}</option>
                ))}
              </select>
              <span className="text-xs text-slate-500 ml-auto">Live availability for Day {finderFilter.dayOfWeek}, Period {finderFilter.periodNumber}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <h3 className="text-xs font-bold uppercase text-emerald-700 mb-3">Free Faculty ({freeResults.faculty.length})</h3>
                <div className="space-y-1.5 max-h-72 overflow-y-auto text-xs">
                  {freeResults.faculty.map((f) => (
                    <div key={f.id} className="p-2 rounded-lg bg-emerald-50/50 border border-emerald-100 font-medium text-slate-800">{f.full_name} ({f.employee_code})</div>
                  ))}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <h3 className="text-xs font-bold uppercase text-blue-700 mb-3">Vacant Classrooms ({freeResults.classrooms.length})</h3>
                <div className="space-y-1.5 max-h-72 overflow-y-auto text-xs">
                  {freeResults.classrooms.map((c) => (
                    <div key={c.id} className="p-2 rounded-lg bg-blue-50/50 border border-blue-100 font-medium text-slate-800">{c.room_number} • {c.room_type} (Cap {c.capacity})</div>
                  ))}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <h3 className="text-xs font-bold uppercase text-indigo-700 mb-3">Available Labs ({freeResults.labs.length})</h3>
                <div className="space-y-1.5 max-h-72 overflow-y-auto text-xs">
                  {freeResults.labs.map((l) => (
                    <div key={l.id} className="p-2 rounded-lg bg-indigo-50/50 border border-indigo-100 font-medium text-slate-800">{l.code} — {l.name} (Cap {l.capacity})</div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
