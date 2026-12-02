import React, { useState, useEffect, useCallback } from 'react';
import { Users, MapPin, ShieldCheck } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function TransDriversStaffRoutesPage({ mode = 'routes' }) {
  const toast = useToast();
  const [drivers, setDrivers] = useState([]);
  const [conductors, setConductors] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drvForm, setDrvForm] = useState({
    full_name: '', phone: '', licence_number: '', licence_expiry_date: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
  });
  const [condForm, setCondForm] = useState({ full_name: '', phone: '', role_type: mode === 'staff' ? 'supervisor' : 'conductor' });
  const [routeForm, setRouteForm] = useState({
    route_code: '', route_name: '', route_type: 'student', starting_point: '', destination: 'College Main Campus', max_capacity: 50,
  });
  const [stopForm, setStopForm] = useState({ route_id: '', stop_order: 1, stop_name: '', stop_code: '', pickup_time: '07:30', drop_time: '16:50', pickup_zone: 'Zone A' });
  const [asgnForm, setAsgnForm] = useState({ route_id: '', vehicle_id: '', driver_id: '', conductor_id: '' });

  const loadAll = useCallback(async () => {
    try {
      const [dRes, cRes, rRes, vRes] = await Promise.all([
        apiClient.get('/transport/v2/drivers'),
        apiClient.get('/transport/v2/conductors'),
        apiClient.get('/transport/v2/routes'),
        apiClient.get('/transport/v2/vehicles'),
      ]);
      const dList = dRes.data?.data || [];
      const cList = cRes.data?.data || [];
      const rList = rRes.data?.data || [];
      const vList = vRes.data?.data || [];
      setDrivers(dList);
      setConductors(cList);
      setRoutes(rList);
      setVehicles(vList);
      setStopForm((p) => ({ ...p, route_id: p.route_id || rList[0]?.id || '' }));
      setAsgnForm((p) => ({
        ...p,
        route_id: p.route_id || rList[0]?.id || '',
        vehicle_id: p.vehicle_id || vList[0]?.id || '',
        driver_id: p.driver_id || dList[0]?.id || '',
        conductor_id: p.conductor_id || cList[0]?.id || '',
      }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load drivers, staff & routes');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveDriver = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/drivers', drvForm);
      toast?.success('Driver registered (pending verification).');
      setDrvForm((p) => ({ ...p, full_name: '', phone: '', licence_number: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not register driver');
    }
  };

  const handleVerifyDriver = async (id, status) => {
    try {
      await apiClient.patch(`/transport/v2/drivers/${id}/verify`, { verification_status: status });
      toast?.success(`Driver verification marked ${status}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Verification failed');
    }
  };

  const handleSaveConductor = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/conductors', condForm);
      toast?.success('Transport staff / conductor registered.');
      setCondForm((p) => ({ ...p, full_name: '', phone: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not register staff');
    }
  };

  const handleSaveRoute = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/routes', { ...routeForm, max_capacity: Number(routeForm.max_capacity || 50) });
      toast?.success('Route created cleanly.');
      setRouteForm((p) => ({ ...p, route_code: '', route_name: '', starting_point: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not create route');
    }
  };

  const handleSaveStop = async (e) => {
    e.preventDefault();
    if (!stopForm.route_id) return;
    try {
      await apiClient.post(`/transport/v2/routes/${stopForm.route_id}/stops`, { ...stopForm, stop_order: Number(stopForm.stop_order) });
      toast?.success('Route stop & pickup point saved.');
      setStopForm((p) => ({ ...p, stop_name: '', stop_code: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save stop');
    }
  };

  const handleAssignRouteVehicle = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/route-assignments', {
        ...asgnForm,
        driver_id: asgnForm.driver_id || null,
        conductor_id: asgnForm.conductor_id || null,
      });
      toast?.success('Verified vehicle & crew assigned to route cleanly.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Route vehicle assignment blocked');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === 'drivers' || mode === 'add-driver' ? 'Driver Verification & Fleet Crew'
              : mode === 'conductors' ? 'Bus Conductors Registry'
                : mode === 'staff' ? 'Transport Supervisors & Staff'
                  : mode === 'stops' || mode === 'pickup-points' ? 'Route Stops & Pickup Points'
                    : mode === 'route-assignments' ? 'Route-Wise Vehicle & Crew Assignments'
                      : 'Transport Route Directory'}
          </h1>
          <p className="text-sm text-slate-600">Ordered route stops, crew verification gating & configured schedule visualization (zero fake GPS tracking).</p>
        </div>

        {(mode === 'drivers' || mode === 'add-driver') && (
          <div className="space-y-4">
            <form onSubmit={handleSaveDriver} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3">
              <input required placeholder="Driver Full Name *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={drvForm.full_name}
                onChange={(e) => setDrvForm((p) => ({ ...p, full_name: e.target.value }))} />
              <input required placeholder="Phone *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={drvForm.phone}
                onChange={(e) => setDrvForm((p) => ({ ...p, phone: e.target.value }))} />
              <input required placeholder="Licence Number *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={drvForm.licence_number}
                onChange={(e) => setDrvForm((p) => ({ ...p, licence_number: e.target.value }))} />
              <input required type="date" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={drvForm.licence_expiry_date}
                onChange={(e) => setDrvForm((p) => ({ ...p, licence_expiry_date: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Register Driver</button>
            </form>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr><th className="py-2 px-3">Driver</th><th className="py-2 px-3">Licence / Expiry</th><th className="py-2 px-3">Verification</th><th className="py-2 px-3">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {drivers.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2 px-3 font-medium">{d.full_name} <div className="text-xs text-slate-500">{d.phone}</div></td>
                      <td className="py-2 px-3 text-xs">{d.licence_number} · Exp {String(d.licence_expiry_date || '').slice(0, 10)}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{d.verification_status}</span></td>
                      <td className="py-2 px-3 flex gap-1">
                        {d.verification_status !== 'verified' && <button onClick={() => handleVerifyDriver(d.id, 'verified')} className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs">Verify</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(mode === 'conductors' || mode === 'staff') && (
          <div className="space-y-4">
            <form onSubmit={handleSaveConductor} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
              <input required placeholder="Full Name *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={condForm.full_name}
                onChange={(e) => setCondForm((p) => ({ ...p, full_name: e.target.value }))} />
              <input required placeholder="Phone *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={condForm.phone}
                onChange={(e) => setCondForm((p) => ({ ...p, phone: e.target.value }))} />
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={condForm.role_type}
                onChange={(e) => setCondForm((p) => ({ ...p, role_type: e.target.value }))}>
                <option value="conductor">Conductor</option>
                <option value="supervisor">Transport Supervisor</option>
                <option value="attendant">Bus Attendant</option>
                <option value="helper">Helper</option>
              </select>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Add Staff</button>
            </form>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {conductors.map((c) => (
                  <div key={c.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm">
                    <div className="font-semibold">{c.full_name}</div>
                    <div className="text-xs text-slate-500">{c.role_type} · {c.phone} · {c.assigned_vehicle || 'Unassigned'}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {(mode === 'routes' || mode === 'create-route') && (
          <form onSubmit={handleSaveRoute} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3">
            <input required placeholder="Code (e.g. RT-01) *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={routeForm.route_code}
              onChange={(e) => setRouteForm((p) => ({ ...p, route_code: e.target.value }))} />
            <input required placeholder="Route Name *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={routeForm.route_name}
              onChange={(e) => setRouteForm((p) => ({ ...p, route_name: e.target.value }))} />
            <input required placeholder="Starting Point *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={routeForm.starting_point}
              onChange={(e) => setRouteForm((p) => ({ ...p, starting_point: e.target.value }))} />
            <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={routeForm.route_type}
              onChange={(e) => setRouteForm((p) => ({ ...p, route_type: e.target.value }))}>
              <option value="student">Student Route</option>
              <option value="faculty">Faculty Route</option>
              <option value="mixed">Mixed Route</option>
              <option value="special_event">Special Event Route</option>
            </select>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Create Route</button>
          </form>
        )}

        {(mode === 'stops' || mode === 'pickup-points' || mode === 'routes') && (
          <form onSubmit={handleSaveStop} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-3">
            <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={stopForm.route_id}
              onChange={(e) => setStopForm((p) => ({ ...p, route_id: e.target.value }))}>
              <option value="">Select Route *</option>
              {routes.map((r) => <option key={r.id} value={r.id}>{r.route_code} — {r.route_name}</option>)}
            </select>
            <input required type="number" min="1" placeholder="Order #" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={stopForm.stop_order}
              onChange={(e) => setStopForm((p) => ({ ...p, stop_order: e.target.value }))} />
            <input required placeholder="Stop Code *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={stopForm.stop_code}
              onChange={(e) => setStopForm((p) => ({ ...p, stop_code: e.target.value }))} />
            <input required placeholder="Stop Name *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={stopForm.stop_name}
              onChange={(e) => setStopForm((p) => ({ ...p, stop_name: e.target.value }))} />
            <input placeholder="Pickup Zone" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={stopForm.pickup_zone}
              onChange={(e) => setStopForm((p) => ({ ...p, pickup_zone: e.target.value }))} />
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold">Save Stop</button>
          </form>
        )}

        {(mode === 'route-assignments' || mode === 'routes') && (
          <form onSubmit={handleAssignRouteVehicle} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3">
            <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={asgnForm.route_id}
              onChange={(e) => setAsgnForm((p) => ({ ...p, route_id: e.target.value }))}>
              {routes.map((r) => <option key={r.id} value={r.id}>{r.route_code} — {r.route_name}</option>)}
            </select>
            <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={asgnForm.vehicle_id}
              onChange={(e) => setAsgnForm((p) => ({ ...p, vehicle_id: e.target.value }))}>
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number} ({v.status})</option>)}
            </select>
            <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={asgnForm.driver_id}
              onChange={(e) => setAsgnForm((p) => ({ ...p, driver_id: e.target.value }))}>
              <option value="">Assign Verified Driver</option>
              {drivers.map((d) => <option key={d.id} value={d.id}>{d.full_name} ({d.verification_status})</option>)}
            </select>
            <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={asgnForm.conductor_id}
              onChange={(e) => setAsgnForm((p) => ({ ...p, conductor_id: e.target.value }))}>
              <option value="">Assign Conductor</option>
              {conductors.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
            </select>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Assign Route Crew</button>
          </form>
        )}

        <div className="space-y-4">
          {routes.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">{r.route_code} — {r.route_name}</h3>
                  <div className="text-xs text-slate-500">{r.starting_point} → {r.destination} · {r.operating_days} · Free Seats: {r.remaining_capacity}/{r.usable_capacity}</div>
                </div>
                <div className="text-xs text-slate-600">Vehicle: <strong>{r.registration_number || 'Unassigned'}</strong> · Driver: <strong>{r.driver_name || 'Unassigned'}</strong></div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {(r.stops || []).map((st) => (
                  <span key={st.id} className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs text-slate-700">
                    #{st.stop_order} {st.stop_name} ({st.pickup_zone}) {st.pickup_time ? `· ${String(st.pickup_time).slice(0, 5)}` : ''}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </PageTransition>
  );
}
