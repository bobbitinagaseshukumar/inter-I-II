import React, { useState, useEffect, useCallback } from 'react';
import { Clock, Wrench, DollarSign, MessageSquare } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function TransTripsMaintFuelComplaintsPage({ mode = 'trips' }) {
  const toast = useToast();
  const [routes, setRoutes] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [trips, setTrips] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [maint, setMaint] = useState([]);
  const [fuel, setFuel] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [tripForm, setTripForm] = useState({ route_id: '', vehicle_id: '', trip_type: 'morning_pickup', scheduled_departure: new Date().toISOString().slice(0, 16) });
  const [maintForm, setMaintForm] = useState({ vehicle_id: '', maintenance_type: 'Routine Servicing', description: '', estimated_cost: 3500, marks_vehicle_unsafe: false, create_expense_request: true });
  const [fuelForm, setFuelForm] = useState({ vehicle_id: '', fuel_type: 'Diesel', quantity_liters: 40, rate_per_liter: 94, odometer_reading: 12000, fuel_station: 'HPCL Campus Pump', create_expense_request: true });
  const [expForm, setExpForm] = useState({ vehicle_id: '', title: '', expense_category_label: 'Insurance', estimated_amount: 15000 });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, trRes, attRes, mRes, fRes, eRes, cRes] = await Promise.all([
        apiClient.get('/transport/v2/reference-options'),
        apiClient.get('/transport/v2/trips'),
        apiClient.get('/transport/v2/attendance'),
        apiClient.get('/transport/v2/maintenance'),
        apiClient.get('/transport/v2/fuel'),
        apiClient.get('/transport/v2/expenses'),
        apiClient.get('/transport/v2/complaints'),
      ]);
      const rf = rfRes.data?.data || {};
      const rList = rf.routes || [];
      const vList = rf.vehicles || [];
      setRoutes(rList);
      setVehicles(vList);
      setTrips(trRes.data?.data || []);
      setAttendance(attRes.data?.data || []);
      setMaint(mRes.data?.data || []);
      setFuel(fRes.data?.data || []);
      setExpenses(eRes.data?.data || []);
      setComplaints(cRes.data?.data || []);
      const v0 = vList[0]?.id || '';
      setTripForm((p) => ({ ...p, route_id: p.route_id || rList[0]?.id || '', vehicle_id: p.vehicle_id || v0 }));
      setMaintForm((p) => ({ ...p, vehicle_id: p.vehicle_id || v0 }));
      setFuelForm((p) => ({ ...p, vehicle_id: p.vehicle_id || v0 }));
      setExpForm((p) => ({ ...p, vehicle_id: p.vehicle_id || v0 }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load fleet operations');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateTrip = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/trips', { ...tripForm, scheduled_departure: new Date(tripForm.scheduled_departure).toISOString() });
      toast?.success('Daily trip scheduled cleanly.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Trip scheduling blocked by eligibility check');
    }
  };

  const handleCreateMaint = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/maintenance', { ...maintForm, estimated_cost: Number(maintForm.estimated_cost) });
      toast?.success('Vehicle maintenance logged cleanly.');
      setMaintForm((p) => ({ ...p, description: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not log maintenance');
    }
  };

  const handleRecordFuel = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/transport/v2/fuel', {
        ...fuelForm,
        quantity_liters: Number(fuelForm.quantity_liters),
        rate_per_liter: Number(fuelForm.rate_per_liter),
        odometer_reading: Number(fuelForm.odometer_reading),
      });
      if (res.data?.data?.is_anomaly_flagged) {
        toast?.warning(`Fuel logged with ODOMETER ANOMALY FLAG: ${res.data.data.anomaly_reason}`);
      } else {
        toast?.success('Fuel voucher & expense link saved.');
      }
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not record fuel purchase');
    }
  };

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/expenses', { ...expForm, estimated_amount: Number(expForm.estimated_amount) });
      toast?.success('Vehicle expense request submitted to Expense Management.');
      setExpForm((p) => ({ ...p, title: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not create expense request');
    }
  };

  const handleResolveComplaint = async (cid, status) => {
    try {
      await apiClient.patch(`/transport/v2/complaints/${cid}`, { status });
      toast?.success(`Complaint updated to ${status}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not update complaint');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === 'attendance' ? 'Isolated Bus Boarding & Drop-Off Attendance'
              : mode === 'maintenance' ? 'Vehicle Servicing & Maintenance Workflows'
                : mode === 'fuel' ? 'Fuel Consumption & Odometer Anomaly Tracking'
                  : mode === 'expenses' ? 'Vehicle Expenses (Integrated Expense Ledger)'
                    : mode === 'complaints' ? 'Transport Complaints & Safety Desk'
                      : 'Daily Bus Trip Schedules'}
          </h1>
          <p className="text-sm text-slate-600">Operational trips, isolated transport attendance, fuel logs & canonical Expense/Complaint integrations.</p>
        </div>

        {mode === 'trips' && (
          <div className="space-y-4">
            <form onSubmit={handleCreateTrip} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={tripForm.route_id}
                onChange={(e) => setTripForm((p) => ({ ...p, route_id: e.target.value }))}>
                {routes.map((r) => <option key={r.id} value={r.id}>{r.route_code} — {r.route_name}</option>)}
              </select>
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={tripForm.vehicle_id}
                onChange={(e) => setTripForm((p) => ({ ...p, vehicle_id: e.target.value }))}>
                {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number} ({v.status})</option>)}
              </select>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={tripForm.trip_type}
                onChange={(e) => setTripForm((p) => ({ ...p, trip_type: e.target.value }))}>
                <option value="morning_pickup">Morning Pickup</option>
                <option value="evening_drop">Evening Drop</option>
                <option value="special_trip">Special Trip</option>
              </select>
              <input type="datetime-local" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={tripForm.scheduled_departure}
                onChange={(e) => setTripForm((p) => ({ ...p, scheduled_departure: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Schedule Trip</button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr><th className="py-2 px-3">Trip No</th><th className="py-2 px-3">Route / Vehicle</th><th className="py-2 px-3">Type</th><th className="py-2 px-3">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trips.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 px-3 font-mono text-xs">{t.trip_number}</td>
                      <td className="py-2 px-3">{t.route_code} · {t.registration_number}</td>
                      <td className="py-2 px-3">{t.trip_type}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs">{t.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'attendance' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-indigo-600" /> Bus Boarding & Drop Records ({attendance.length})</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr><th className="py-2 px-3">Trip</th><th className="py-2 px-3">Student</th><th className="py-2 px-3">Stop</th><th className="py-2 px-3">Status / Mode</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 px-3 font-mono text-xs">{a.trip_number}</td>
                    <td className="py-2 px-3 font-medium">{a.student_name} ({a.admission_number})</td>
                    <td className="py-2 px-3">{a.boarding_stop_name || '—'}</td>
                    <td className="py-2 px-3">{a.attendance_status} ({a.verification_mode})</td>
                  </tr>
                ))}
                {!attendance.length && <tr><td colSpan={4} className="py-6 text-center text-slate-500">No transport attendance records yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'maintenance' && (
          <div className="space-y-4">
            <form onSubmit={handleCreateMaint} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={maintForm.vehicle_id}
                onChange={(e) => setMaintForm((p) => ({ ...p, vehicle_id: e.target.value }))}>
                {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number}</option>)}
              </select>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={maintForm.maintenance_type}
                onChange={(e) => setMaintForm((p) => ({ ...p, maintenance_type: e.target.value }))}>
                <option value="Routine Servicing">Routine Servicing</option>
                <option value="Engine Maintenance">Engine Maintenance</option>
                <option value="Brake Inspection">Brake Inspection</option>
                <option value="Tyre Replacement">Tyre Replacement</option>
              </select>
              <input required placeholder="Description *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={maintForm.description}
                onChange={(e) => setMaintForm((p) => ({ ...p, description: e.target.value }))} />
              <input required type="number" min="0" placeholder="Est. Cost ₹" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={maintForm.estimated_cost}
                onChange={(e) => setMaintForm((p) => ({ ...p, estimated_cost: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold">Log Maintenance</button>
            </form>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr><th className="py-2 px-3">Ref / Vehicle</th><th className="py-2 px-3">Type / Description</th><th className="py-2 px-3">Cost</th><th className="py-2 px-3">Expense Req</th><th className="py-2 px-3">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {maint.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 px-3 font-medium">{m.maintenance_number} <div className="text-xs text-slate-500">{m.registration_number}</div></td>
                      <td className="py-2 px-3">{m.maintenance_type} — {m.description}</td>
                      <td className="py-2 px-3">₹{Number(m.estimated_cost || 0).toFixed(2)}</td>
                      <td className="py-2 px-3 text-xs">{m.expense_request_number || '—'}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{m.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'fuel' && (
          <div className="space-y-4">
            <form onSubmit={handleRecordFuel} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={fuelForm.vehicle_id}
                onChange={(e) => setFuelForm((p) => ({ ...p, vehicle_id: e.target.value }))}>
                {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number}</option>)}
              </select>
              <input required type="number" step="0.1" placeholder="Liters" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={fuelForm.quantity_liters}
                onChange={(e) => setFuelForm((p) => ({ ...p, quantity_liters: e.target.value }))} />
              <input required type="number" step="0.1" placeholder="Rate ₹/L" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={fuelForm.rate_per_liter}
                onChange={(e) => setFuelForm((p) => ({ ...p, rate_per_liter: e.target.value }))} />
              <input required type="number" step="0.1" placeholder="Odometer KM" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={fuelForm.odometer_reading}
                onChange={(e) => setFuelForm((p) => ({ ...p, odometer_reading: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold">Record Fuel</button>
            </form>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr><th className="py-2 px-3">Voucher / Vehicle</th><th className="py-2 px-3">Qty / Amount</th><th className="py-2 px-3">Odometer / Mileage</th><th className="py-2 px-3">Anomaly Flag</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fuel.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2 px-3 font-medium">{f.fuel_voucher_no} <div className="text-xs text-slate-500">{f.registration_number}</div></td>
                      <td className="py-2 px-3">{f.quantity_liters}L · ₹{f.total_amount}</td>
                      <td className="py-2 px-3">{f.odometer_reading} km · {f.mileage_kmpl} km/L</td>
                      <td className="py-2 px-3">{f.is_anomaly_flagged ? <span className="text-red-600 font-semibold text-xs">{f.anomaly_reason}</span> : 'OK'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'expenses' && (
          <div className="space-y-4">
            <form onSubmit={handleCreateExpense} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={expForm.vehicle_id}
                onChange={(e) => setExpForm((p) => ({ ...p, vehicle_id: e.target.value }))}>
                {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number}</option>)}
              </select>
              <input required placeholder="Expense Title *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={expForm.title}
                onChange={(e) => setExpForm((p) => ({ ...p, title: e.target.value }))} />
              <input required type="number" min="1" placeholder="Amount ₹ *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={expForm.estimated_amount}
                onChange={(e) => setExpForm((p) => ({ ...p, estimated_amount: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Submit Expense Request</button>
            </form>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr><th className="py-2 px-3">Expense Req</th><th className="py-2 px-3">Vehicle</th><th className="py-2 px-3">Est / Paid</th><th className="py-2 px-3">Approval / Payment</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenses.map((ex) => (
                    <tr key={ex.id}>
                      <td className="py-2 px-3 font-medium">{ex.request_number} — {ex.title}</td>
                      <td className="py-2 px-3">{ex.registration_number || 'Fleet'}</td>
                      <td className="py-2 px-3">Est ₹{ex.estimated_amount} · Paid ₹{ex.paid_amount}</td>
                      <td className="py-2 px-3 text-xs">{ex.approval_status} · {ex.payment_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'complaints' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2"><MessageSquare className="w-4 h-4 text-red-600" /> Transport Complaints ({complaints.length})</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr><th className="py-2 px-3">Ticket</th><th className="py-2 px-3">Category / Issue</th><th className="py-2 px-3">Route / Vehicle</th><th className="py-2 px-3">Status</th><th className="py-2 px-3">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {complaints.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 px-3 font-mono text-xs">{c.complaint_ticket}</td>
                    <td className="py-2 px-3 font-medium">{c.subject} <div className="text-xs text-slate-500">{c.description}</div></td>
                    <td className="py-2 px-3 text-xs">{c.route_name || '—'} · {c.registration_number || '—'}</td>
                    <td className="py-2 px-3">{c.status}</td>
                    <td className="py-2 px-3">
                      {c.status !== 'resolved' && (
                        <button onClick={() => handleResolveComplaint(c.complaint_id, 'resolved')} className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs">Mark Resolved</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
