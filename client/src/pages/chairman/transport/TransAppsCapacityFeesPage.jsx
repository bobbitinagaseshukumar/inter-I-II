import React, { useState, useEffect, useCallback } from 'react';
import { CheckSquare, Users, DollarSign, Layers } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function TransAppsCapacityFeesPage({ mode = 'applications' }) {
  const toast = useToast();
  const [applications, setApplications] = useState([]);
  const [stuAssignments, setStuAssignments] = useState([]);
  const [passes, setPasses] = useState([]);
  const [facAssignments, setFacAssignments] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [feeConfigs, setFeeConfigs] = useState([]);
  const [feeLedger, setFeeLedger] = useState([]);
  const [cfgForm, setCfgForm] = useState({ route_id: '', pickup_zone: 'Zone A', fee_amount: 12000, payment_frequency: 'annual' });

  const loadAll = useCallback(async () => {
    try {
      const [aRes, saRes, faRes, vRes, rRes, fcRes, flRes, pRes] = await Promise.all([
        apiClient.get('/transport/v2/applications'),
        apiClient.get('/transport/v2/student-assignments'),
        apiClient.get('/transport/v2/faculty-assignments'),
        apiClient.get('/transport/v2/vehicles'),
        apiClient.get('/transport/v2/routes'),
        apiClient.get('/transport/v2/fee-configs'),
        apiClient.get('/transport/v2/fee-ledger'),
        apiClient.get('/transport/v2/passes').catch(() => ({ data: { data: [] } })),
      ]);
      const rList = rRes.data?.data || [];
      setApplications(aRes.data?.data || []);
      setStuAssignments(saRes.data?.data || []);
      setFacAssignments(faRes.data?.data || []);
      setVehicles(vRes.data?.data || []);
      setRoutes(rList);
      setFeeConfigs(fcRes.data?.data || []);
      setFeeLedger(flRes.data?.data || []);
      setPasses(pRes.data?.data || []);
      setCfgForm((p) => ({ ...p, route_id: p.route_id || rList[0]?.id || '' }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load transport applications & fees');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleDecision = async (appId, decision) => {
    try {
      await apiClient.post(`/transport/v2/applications/${appId}/review`, { decision });
      toast?.success(`Application ${decision} cleanly.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Application action failed');
    }
  };

  const handleSaveFeeCfg = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/fee-configs', { ...cfgForm, fee_amount: Number(cfgForm.fee_amount), route_id: cfgForm.route_id || null });
      toast?.success('Transport fee configuration saved cleanly.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save fee configuration');
    }
  };

  const handlePassStatus = async (passId, status) => {
    try {
      await apiClient.patch(`/transport/v2/passes/${passId}/status`, { status });
      toast?.success(`Bus pass marked ${status}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not update bus pass');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === 'approve' ? 'Approve Transport Applications & Assign Seats'
              : mode === 'student-assignments' ? 'Student Transport Assignments & History'
                : mode === 'faculty-assignments' ? 'Faculty Transport Assignments'
                  : mode === 'capacity' ? 'Vehicle & Route Seat Capacity Matrix'
                    : mode === 'fees' || mode === 'fee-collection' ? 'Transport Fee Rules & Student Fee Ledger'
                      : 'Student Transport Applications'}
          </h1>
          <p className="text-sm text-slate-600">Transactional capacity enforcement & direct integration with canonical Fee Management (`TRANSPORT_FEE`).</p>
        </div>

        {(mode === 'applications' || mode === 'approve') && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2"><CheckSquare className="w-4 h-4 text-indigo-600" /> Applications ({applications.length})</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr><th className="py-2 px-3">Ref / Student</th><th className="py-2 px-3">Requested Route / Stop</th><th className="py-2 px-3">Status</th><th className="py-2 px-3">Decisions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 px-3 font-medium">{a.student_name} <div className="text-xs text-slate-500">{a.application_number} · {a.admission_number} · <span className="uppercase font-semibold">{a.request_type || 'new'}</span></div></td>
                    <td className="py-2 px-3">{a.route_code} — {a.route_name} <div className="text-xs text-slate-500">{a.pickup_stop_name || 'Standard Stop'}</div></td>
                    <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{a.status}</span></td>
                    <td className="py-2 px-3 flex flex-wrap gap-1">
                      {['pending', 'under_review', 'waitlisted'].includes(a.status) && (
                        <>
                          <button onClick={() => handleDecision(a.id, 'approved')} className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs">Approve & Assign</button>
                          <button onClick={() => handleDecision(a.id, 'waitlisted')} className="px-2.5 py-1 rounded bg-amber-600 text-white text-xs">Waitlist</button>
                          <button onClick={() => handleDecision(a.id, 'rejected')} className="px-2.5 py-1 rounded bg-red-600 text-white text-xs">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {!applications.length && <tr><td colSpan={4} className="py-6 text-center text-slate-500">No applications queued.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'student-assignments' && (
          <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2"><Users className="w-4 h-4 text-emerald-600" /> Student Route Assignments ({stuAssignments.length})</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr><th className="py-2 px-3">Student</th><th className="py-2 px-3">Route & Vehicle</th><th className="py-2 px-3">Pickup Stop Snapshot</th><th className="py-2 px-3">Fee Linked</th><th className="py-2 px-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stuAssignments.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 px-3 font-medium">{s.student_name} <div className="text-xs text-slate-500">{s.admission_number}</div></td>
                    <td className="py-2 px-3">{s.route_code} · {s.registration_number || 'Pending'}</td>
                    <td className="py-2 px-3 text-slate-600">{s.pickup_stop_name_snapshot}</td>
                    <td className="py-2 px-3 font-semibold">₹{Number(s.fee_amount || 0).toFixed(2)}</td>
                    <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-xs">{s.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-base font-semibold text-slate-900 mb-3">Issued Digital Bus Passes ({passes.length})</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr><th className="py-2 px-3">Pass No</th><th className="py-2 px-3">Student</th><th className="py-2 px-3">Route / Vehicle</th><th className="py-2 px-3">Valid Until</th><th className="py-2 px-3">Status</th><th className="py-2 px-3">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {passes.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 px-3 font-mono text-xs">{p.pass_number}</td>
                    <td className="py-2 px-3 font-medium">{p.student_name} ({p.admission_number})</td>
                    <td className="py-2 px-3">{p.route_code} · {p.registration_number || '—'}</td>
                    <td className="py-2 px-3 text-xs">{String(p.valid_until || '').slice(0, 10)}</td>
                    <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{p.status}</span></td>
                    <td className="py-2 px-3">
                      {p.status === 'active' && (
                        <button onClick={() => handlePassStatus(p.id, 'cancelled')} className="px-2 py-1 rounded bg-red-600 text-white text-xs">Revoke</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        )}

        {mode === 'faculty-assignments' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-base font-semibold text-slate-900 mb-3">Faculty Transport Assignments ({facAssignments.length})</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr><th className="py-2 px-3">Faculty</th><th className="py-2 px-3">Route / Vehicle</th><th className="py-2 px-3">Pickup Stop</th><th className="py-2 px-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {facAssignments.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2 px-3 font-medium">{f.faculty_name} ({f.employee_code})</td>
                    <td className="py-2 px-3">{f.route_code} · {f.registration_number}</td>
                    <td className="py-2 px-3">{f.pickup_stop_name_snapshot || 'Main Gate'}</td>
                    <td className="py-2 px-3">{f.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'capacity' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4">
            {vehicles.map((v) => (
              <div key={v.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1 text-sm">
                <div className="font-bold text-slate-900">{v.registration_number} ({v.vehicle_name})</div>
                <div className="text-xs text-slate-500">Seating: {v.seating_capacity} · Reserved: {v.reserved_seats || 0}</div>
                <div className="text-xs text-slate-700 font-semibold pt-1">Active Students: {v.active_students_count} · Faculty: {v.active_faculty_count} · Free: {v.remaining_capacity}</div>
              </div>
            ))}
          </div>
        )}

        {(mode === 'fees' || mode === 'fee-collection') && (
          <div className="space-y-4">
            <form onSubmit={handleSaveFeeCfg} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={cfgForm.route_id}
                onChange={(e) => setCfgForm((p) => ({ ...p, route_id: e.target.value }))}>
                <option value="">All Routes Default</option>
                {routes.map((r) => <option key={r.id} value={r.id}>{r.route_code} — {r.route_name}</option>)}
              </select>
              <input required placeholder="Zone Name" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={cfgForm.pickup_zone}
                onChange={(e) => setCfgForm((p) => ({ ...p, pickup_zone: e.target.value }))} />
              <input required type="number" min="0" placeholder="Fee Amount ₹" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={cfgForm.fee_amount}
                onChange={(e) => setCfgForm((p) => ({ ...p, fee_amount: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Save Fee Rule</button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2"><DollarSign className="w-4 h-4 text-emerald-600" /> Canonical Transport Fee Charges ({feeLedger.length})</h2>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr><th className="py-2 px-3">Student</th><th className="py-2 px-3">Route / Stop</th><th className="py-2 px-3">Charge / Paid / Balance</th><th className="py-2 px-3">Account Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {feeLedger.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2 px-3 font-medium">{f.student_name} ({f.admission_number})</td>
                      <td className="py-2 px-3">{f.route_code || '—'} · {f.pickup_stop_name_snapshot || '—'}</td>
                      <td className="py-2 px-3 font-semibold">₹{f.net_amount} · Paid ₹{f.paid_amount} · Bal ₹{f.balance_amount}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{f.account_status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
