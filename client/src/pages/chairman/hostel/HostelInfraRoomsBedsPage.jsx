import React, { useState, useEffect, useCallback } from 'react';
import { Building, Layers, PlusCircle, CheckSquare } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function HostelInfraRoomsBedsPage({ mode = 'buildings' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ hostels: [], blocks: [], floors: [], rooms: [], beds: [] });
  const [hostelForm, setHostelForm] = useState({ hostel_code: '', hostel_name: '', hostel_category: 'Boys Hostel', gender_eligibility: 'male', floors_count: 3, total_bed_capacity: 100, address: '', contact_number: '' });
  const [blockForm, setBlockForm] = useState({ hostel_id: '', block_code: '', block_name: '', gender_eligibility: 'male', floors_count: 3, declared_capacity: 60 });
  const [floorForm, setFloorForm] = useState({ hostel_id: '', block_id: '', floor_number: 1, floor_name: 'First Floor', floor_capacity: 20 });
  const [roomForm, setRoomForm] = useState({ hostel_id: '', block_id: '', floor_id: '', room_number: '', room_type: 'double', room_capacity: 2, has_ac: false, has_attached_bathroom: false, auto_generate_beds: true });
  const [bedForm, setBedForm] = useState({ hostel_id: '', block_id: '', room_id: '', bed_number: '', bed_type: 'Single Cot', status: 'available' });

  const loadAll = useCallback(async () => {
    try {
      const res = await apiClient.get('/hostel/v2/reference-options');
      const d = res.data?.data || {};
      setRefs(d);
      const firstH = d.hostels?.[0]?.id || '';
      const firstB = d.blocks?.[0]?.id || '';
      const firstR = d.rooms?.[0]?.id || '';
      setBlockForm((p) => ({ ...p, hostel_id: p.hostel_id || firstH }));
      setFloorForm((p) => ({ ...p, hostel_id: p.hostel_id || firstH, block_id: p.block_id || firstB }));
      setRoomForm((p) => ({ ...p, hostel_id: p.hostel_id || firstH, block_id: p.block_id || firstB }));
      setBedForm((p) => ({ ...p, hostel_id: p.hostel_id || firstH, block_id: p.block_id || firstB, room_id: p.room_id || firstR }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load hostel infrastructure');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitHostel = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/hostels', hostelForm);
      toast?.success('Hostel building registered cleanly.');
      setHostelForm({ hostel_code: '', hostel_name: '', hostel_category: 'Boys Hostel', gender_eligibility: 'male', floors_count: 3, total_bed_capacity: 100, address: '', contact_number: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save hostel');
    }
  };

  const submitBlock = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/blocks', blockForm);
      toast?.success('Hostel block saved cleanly.');
      setBlockForm((p) => ({ ...p, block_code: '', block_name: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Block capacity or validation failed');
    }
  };

  const submitFloor = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/floors', floorForm);
      toast?.success('Hostel floor created.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not create floor');
    }
  };

  const submitRoom = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/rooms', { ...roomForm, floor_id: roomForm.floor_id || null });
      toast?.success('Room & bed slots generated cleanly.');
      setRoomForm((p) => ({ ...p, room_number: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save room');
    }
  };

  const submitBed = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/beds', bedForm);
      toast?.success('Bed inventory unit added.');
      setBedForm((p) => ({ ...p, bed_number: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save bed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Building className="w-6 h-6 text-indigo-600" />
            Hostel Infrastructure, Blocks, Floors, Rooms & Bed Capacity ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            Hierarchy management: Hostels &rarr; Blocks &rarr; Floors &rarr; Rooms &rarr; Individual Numbered Beds.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={submitHostel} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><PlusCircle className="w-4 h-4 text-indigo-600" /> Add Hostel Building</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Code (e.g. BH-01)" value={hostelForm.hostel_code} onChange={(e) => setHostelForm({ ...hostelForm, hostel_code: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Hostel Name" value={hostelForm.hostel_name} onChange={(e) => setHostelForm({ ...hostelForm, hostel_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={hostelForm.hostel_category} onChange={(e) => setHostelForm({ ...hostelForm, hostel_category: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="Boys Hostel">Boys Hostel</option>
                <option value="Girls Hostel">Girls Hostel</option>
                <option value="Staff Accommodation">Staff Accommodation</option>
                <option value="Guest Accommodation">Guest Accommodation</option>
              </select>
              <select value={hostelForm.gender_eligibility} onChange={(e) => setHostelForm({ ...hostelForm, gender_eligibility: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="male">Male Only</option>
                <option value="female">Female Only</option>
                <option value="co_ed">Co-Ed</option>
                <option value="staff">Staff</option>
              </select>
              <input type="number" min="1" placeholder="Total Bed Capacity" value={hostelForm.total_bed_capacity} onChange={(e) => setHostelForm({ ...hostelForm, total_bed_capacity: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Emergency Contact" value={hostelForm.contact_number} onChange={(e) => setHostelForm({ ...hostelForm, contact_number: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Save Hostel Building</button>
          </form>

          <form onSubmit={submitBlock} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><Layers className="w-4 h-4 text-emerald-600" /> Add Block / Wing</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={blockForm.hostel_id} onChange={(e) => setBlockForm({ ...blockForm, hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Hostel</option>
                {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_code} - {h.hostel_name}</option>)}
              </select>
              <input required placeholder="Block Code (e.g. BLK-A)" value={blockForm.block_code} onChange={(e) => setBlockForm({ ...blockForm, block_code: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Block Name" value={blockForm.block_name} onChange={(e) => setBlockForm({ ...blockForm, block_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input type="number" min="0" placeholder="Declared Bed Capacity" value={blockForm.declared_capacity} onChange={(e) => setBlockForm({ ...blockForm, declared_capacity: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium">Save Hostel Block</button>
          </form>

          <form onSubmit={submitFloor} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Configure Floor</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <select required value={floorForm.hostel_id} onChange={(e) => setFloorForm({ ...floorForm, hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Hostel</option>
                {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_name}</option>)}
              </select>
              <select required value={floorForm.block_id} onChange={(e) => setFloorForm({ ...floorForm, block_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Block</option>
                {refs.blocks?.filter((b) => !floorForm.hostel_id || b.hostel_id === floorForm.hostel_id).map((b) => <option key={b.id} value={b.id}>{b.block_name}</option>)}
              </select>
              <input type="number" min="0" value={floorForm.floor_number} onChange={(e) => setFloorForm({ ...floorForm, floor_number: e.target.value })} placeholder="Floor #" className="border rounded-lg px-3 py-2" />
              <input required value={floorForm.floor_name} onChange={(e) => setFloorForm({ ...floorForm, floor_name: e.target.value })} placeholder="Floor Label" className="border rounded-lg px-3 py-2 sm:col-span-2" />
              <input type="number" min="0" value={floorForm.floor_capacity} onChange={(e) => setFloorForm({ ...floorForm, floor_capacity: e.target.value })} placeholder="Cap" className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium">Add Floor</button>
          </form>

          <form onSubmit={submitRoom} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Create Hostel Room (Auto-Generates Beds)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <select required value={roomForm.hostel_id} onChange={(e) => setRoomForm({ ...roomForm, hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Hostel</option>
                {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_name}</option>)}
              </select>
              <select required value={roomForm.block_id} onChange={(e) => setRoomForm({ ...roomForm, block_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Block</option>
                {refs.blocks?.filter((b) => !roomForm.hostel_id || b.hostel_id === roomForm.hostel_id).map((b) => <option key={b.id} value={b.id}>{b.block_name}</option>)}
              </select>
              <input required placeholder="Room # (e.g. 101)" value={roomForm.room_number} onChange={(e) => setRoomForm({ ...roomForm, room_number: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={roomForm.room_type} onChange={(e) => setRoomForm({ ...roomForm, room_type: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="single">Single</option>
                <option value="double">Double</option>
                <option value="three_sharing">Three Sharing</option>
                <option value="four_sharing">Four Sharing</option>
                <option value="dormitory">Dormitory</option>
              </select>
              <input type="number" min="1" max="30" value={roomForm.room_capacity} onChange={(e) => setRoomForm({ ...roomForm, room_capacity: e.target.value })} placeholder="Bed Cap" className="border rounded-lg px-3 py-2" />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={roomForm.has_ac} onChange={(e) => setRoomForm({ ...roomForm, has_ac: e.target.checked })} /> A/C Room
              </label>
            </div>
            <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded-lg text-sm font-medium">Create Room & Beds</button>
          </form>
        </div>

        <form onSubmit={submitBed} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-3 items-center text-sm">
          <span className="font-semibold text-slate-800">Manual Bed Unit:</span>
          <select required value={bedForm.room_id} onChange={(e) => {
            const rm = refs.rooms?.find((r) => r.id === e.target.value);
            setBedForm({ ...bedForm, room_id: e.target.value, hostel_id: rm?.hostel_id || bedForm.hostel_id, block_id: rm?.block_id || bedForm.block_id });
          }} className="border rounded-lg px-3 py-1.5">
            <option value="">Select Room</option>
            {refs.rooms?.map((r) => <option key={r.id} value={r.id}>Room {r.room_number} ({r.room_type})</option>)}
          </select>
          <input required placeholder="Bed # (e.g. B-5)" value={bedForm.bed_number} onChange={(e) => setBedForm({ ...bedForm, bed_number: e.target.value })} className="border rounded-lg px-3 py-1.5" />
          <select value={bedForm.status} onChange={(e) => setBedForm({ ...bedForm, status: e.target.value })} className="border rounded-lg px-3 py-1.5">
            <option value="available">Available</option>
            <option value="reserved">Reserved</option>
            <option value="under_maintenance">Under Maintenance</option>
          </select>
          <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg font-medium">Add Bed</button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><CheckSquare className="w-4 h-4 text-emerald-600" /> Live Rooms & Bed Availability Matrix</h2>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="py-2 px-3">Room</th>
                <th className="py-2 px-3">Type / Cap</th>
                <th className="py-2 px-3">Features</th>
                <th className="py-2 px-3">Occupancy Status</th>
                <th className="py-2 px-3">Beds in Room</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(refs.rooms || []).map((r) => {
                const rBeds = (refs.beds || []).filter((b) => b.room_id === r.id);
                return (
                  <tr key={r.id}>
                    <td className="py-2 px-3 font-medium">Room {r.room_number}</td>
                    <td className="py-2 px-3">{r.room_type} ({r.room_capacity} beds)</td>
                    <td className="py-2 px-3 text-xs">{r.has_ac ? 'A/C · ' : ''}{r.has_attached_bathroom ? 'Attached Bath' : 'Shared Bath'}</td>
                    <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{r.status}</span></td>
                    <td className="py-2 px-3 text-xs">{rBeds.map((b) => `${b.bed_number}:${b.status}`).join(' | ') || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </PageTransition>
  );
}
