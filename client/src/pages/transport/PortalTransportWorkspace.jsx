import React, { useState, useEffect, useCallback } from 'react';
import { Globe, MapPin, DollarSign, Clock } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalTransportWorkspace({ role = 'student' }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [feeLedger, setFeeLedger] = useState([]);
  const [appForm, setAppForm] = useState({ request_type: 'new', requested_route_id: '', requested_pickup_stop_id: '', contact_number: '', student_id: '', remarks: '' });
  const [cmpForm, setCmpForm] = useState({ transport_category: 'Pickup timing', severity: 'medium', subject: '', description: '' });

  const loadAll = useCallback(async () => {
    try {
      if (role === 'accountant') {
        const lRes = await apiClient.get('/transport/v2/fee-ledger');
        setFeeLedger(lRes.data?.data || []);
        return;
      }
      const [myRes, rtRes] = await Promise.all([
        apiClient.get('/transport/v2/my-overview'),
        apiClient.get('/transport/v2/routes'),
      ]);
      const myData = myRes.data?.data || {};
      const rtList = rtRes.data?.data || [];
      setData(myData);
      setRoutes(rtList);
      setAppForm((p) => ({
        ...p,
        requested_route_id: p.requested_route_id || rtList[0]?.id || '',
        requested_pickup_stop_id: p.requested_pickup_stop_id || rtList[0]?.stops?.[0]?.id || '',
        student_id: p.student_id || myData.children?.[0]?.student_id || '',
      }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load transport portal data');
    }
  }, [role, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleApply = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/applications', {
        ...appForm,
        student_id: appForm.student_id || null,
        requested_pickup_stop_id: appForm.requested_pickup_stop_id || null,
      });
      toast?.success('Transport application submitted cleanly!');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Transport application rejected');
    }
  };

  const handleComplaint = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/complaints', cmpForm);
      toast?.success('Transport complaint submitted.');
      setCmpForm({ transport_category: 'Pickup timing', subject: '', description: '' });
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not submit complaint');
    }
  };

  if (role === 'accountant') {
    return (
      <PageTransition>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Accountant Transport Fee Ledger</h1>
            <p className="text-sm text-slate-600">Canonical student transport fee charges & collection status (Fee Management integration).</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr><th className="py-2 px-3">Student</th><th className="py-2 px-3">Route / Pickup</th><th className="py-2 px-3">Fee / Paid / Balance</th><th className="py-2 px-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {feeLedger.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2 px-3 font-medium">{f.student_name} ({f.admission_number})</td>
                    <td className="py-2 px-3">{f.route_code || '—'} · {f.pickup_stop_name_snapshot || '—'}</td>
                    <td className="py-2 px-3">₹{f.net_amount} / Paid ₹{f.paid_amount} / Bal ₹{f.balance_amount}</td>
                    <td className="py-2 px-3">{f.account_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </PageTransition>
    );
  }

  const handleTripAction = async (tripId, status) => {
    try {
      await apiClient.patch(`/transport/v2/trips/${tripId}`, { status });
      toast?.success(`Trip marked ${status}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not update trip');
    }
  };

  if (role === 'driver' || role === 'conductor') {
    const trips = data?.assigned_trips || [];
    return (
      <PageTransition>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Assigned Bus Trips & Routes</h1>
            <p className="text-sm text-slate-600">Configured institutional route schedule & assigned vehicle duties.</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
            {trips.map((t) => (
              <div key={t.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span><strong>{t.trip_number}</strong> · {t.route_code} — {t.route_name} ({t.registration_number})</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">{t.status}</span>
                  {['scheduled', 'ready'].includes(t.status) && (
                    <button onClick={() => handleTripAction(t.id, 'started')} className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs">Start Trip</button>
                  )}
                  {t.status === 'started' && (
                    <>
                      <button onClick={() => handleTripAction(t.id, 'completed')} className="px-2.5 py-1 rounded bg-indigo-600 text-white text-xs">Complete</button>
                      <button onClick={() => handleTripAction(t.id, 'delayed')} className="px-2.5 py-1 rounded bg-amber-600 text-white text-xs">Mark Delayed</button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {!trips.length && <div className="text-slate-500 text-sm py-4">No upcoming assigned bus trips yet.</div>}
          </div>
        </div>
      </PageTransition>
    );
  }

  const selectedRoute = routes.find((r) => r.id === appForm.requested_route_id);

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">College Transport Portal</h1>
          <p className="text-sm text-slate-600">Configured routes, pickup stops, transport application, fee details & issue reporting.</p>
        </div>

        {role === 'parent' ? (
          <div className="space-y-4">
            {(data?.children || []).map((ch) => (
              <div key={ch.student_id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
                <h2 className="font-semibold text-slate-900">{ch.student_name} ({ch.admission_number})</h2>
                {ch.active_assignment ? (
                  <div className="text-sm text-slate-700 space-y-1">
                    <div>Vehicle: <strong>{ch.active_assignment.registration_number}</strong> · Route: <strong>{ch.active_assignment.route_code} ({ch.active_assignment.route_name})</strong> · Pickup: <strong>{ch.active_assignment.pickup_stop_name_snapshot}</strong></div>
                    {ch.bus_pass && (
                      <div className="text-xs text-indigo-700 font-medium">Digital Bus Pass: {ch.bus_pass.pass_number} · Valid until {String(ch.bus_pass.valid_until || '').slice(0, 10)} · QR Token: {ch.bus_pass.qr_token}</div>
                    )}
                    <div className="text-xs text-slate-500">
                      GPS: {ch.gps_status?.configured ? (ch.gps_status.location ? `${ch.gps_status.location.latitude}, ${ch.gps_status.location.longitude}` : 'Awaiting vehicle ping') : 'Live GPS tracking is not enabled'}
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-slate-500">No active transport route assignment yet.</div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2"><MapPin className="w-4 h-4 text-indigo-600" /> My Current Transport Pass</h2>
              {data?.bus_pass && (
                <button type="button" onClick={() => window.print()} className="px-3 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700">Print Bus Pass</button>
              )}
            </div>
            {data?.active_assignment ? (
              <div className="text-sm space-y-1">
                <div>Vehicle: <strong>{data.active_assignment.registration_number} ({data.active_assignment.vehicle_name})</strong></div>
                <div>Route: <strong>{data.active_assignment.route_code} — {data.active_assignment.route_name}</strong></div>
                <div>Pickup Stop: <strong>{data.active_assignment.pickup_stop_name_snapshot}</strong></div>
                {data.bus_pass && (
                  <div className="mt-2 p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs space-y-0.5">
                    <div><strong>Pass No:</strong> {data.bus_pass.pass_number} · <strong>Status:</strong> {data.bus_pass.status}</div>
                    <div><strong>Valid Until:</strong> {String(data.bus_pass.valid_until || '').slice(0, 10)} · <strong>QR Token:</strong> {data.bus_pass.qr_token}</div>
                  </div>
                )}
                <div className="text-xs text-slate-500 pt-1">
                  GPS Tracking: {data.gps_status?.configured ? (data.gps_status.location ? `${data.gps_status.location.latitude}, ${data.gps_status.location.longitude} (${String(data.gps_status.location.recorded_at).slice(0, 19)})` : 'Configured, awaiting real telemetry') : 'Live GPS tracking is not configured'}
                </div>
              </div>
            ) : (
              <div className="text-sm text-slate-500">No active bus seat assigned yet. Submit an application below.</div>
            )}
          </div>
        )}

        <form onSubmit={handleApply} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2"><Globe className="w-4 h-4 text-emerald-600" /> Apply / Update College Transport</h2>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={appForm.request_type}
              onChange={(e) => setAppForm((p) => ({ ...p, request_type: e.target.value }))}>
              <option value="new">New Registration</option>
              <option value="route_change">Route Change</option>
              <option value="stop_change">Stop Change</option>
              <option value="withdrawal">Transport Withdrawal</option>
            </select>
            {role === 'parent' && (
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={appForm.student_id}
                onChange={(e) => setAppForm((p) => ({ ...p, student_id: e.target.value }))}>
                {(data?.children || []).map((c) => <option key={c.student_id} value={c.student_id}>{c.student_name}</option>)}
              </select>
            )}
            <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={appForm.requested_route_id}
              onChange={(e) => setAppForm((p) => ({ ...p, requested_route_id: e.target.value }))}>
              {routes.map((r) => <option key={r.id} value={r.id}>{r.route_code} — {r.route_name} ({r.remaining_capacity} seats left)</option>)}
            </select>
            <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={appForm.requested_pickup_stop_id}
              onChange={(e) => setAppForm((p) => ({ ...p, requested_pickup_stop_id: e.target.value }))}>
              <option value="">Select Pickup Point</option>
              {(selectedRoute?.stops || []).map((s) => <option key={s.id} value={s.id}>#{s.stop_order} {s.stop_name}</option>)}
            </select>
            <input required placeholder="Contact Number *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={appForm.contact_number}
              onChange={(e) => setAppForm((p) => ({ ...p, contact_number: e.target.value }))} />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Submit Transport Application</button>
        </form>

        <form onSubmit={handleComplaint} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
          <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={cmpForm.transport_category}
            onChange={(e) => setCmpForm((p) => ({ ...p, transport_category: e.target.value }))}>
            <option value="Pickup timing">Pickup timing</option>
            <option value="Bus delays">Bus delays</option>
            <option value="Missed stops">Missed stops</option>
            <option value="Safety concerns">Safety concerns</option>
          </select>
          <input required placeholder="Complaint Subject *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={cmpForm.subject}
            onChange={(e) => setCmpForm((p) => ({ ...p, subject: e.target.value }))} />
          <input required placeholder="Details *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={cmpForm.description}
            onChange={(e) => setCmpForm((p) => ({ ...p, description: e.target.value }))} />
          <button type="submit" className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold">Report Issue</button>
        </form>
      </div>
    </PageTransition>
  );
}
