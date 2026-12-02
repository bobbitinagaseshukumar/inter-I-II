import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, Users, DollarSign, Bell, BarChart3, Settings, FileCheck, Shield } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function TransOverviewSettingsPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [logs, setLogs] = useState([]);
  const [settingsForm, setSettingsForm] = useState({
    enforce_valid_vehicle_docs: true,
    enforce_valid_driver_licence: true,
    alert_days_tier_1: 30,
    alert_days_tier_2: 15,
    alert_days_tier_3: 7,
    allow_student_self_application: true,
    allow_faculty_transport: true,
    auto_generate_transport_fee: true,
  });

  const loadAll = useCallback(async () => {
    try {
      const [ovRes, rfRes] = await Promise.all([
        apiClient.get('/transport/v2/overview'),
        apiClient.get('/transport/v2/reference-options'),
      ]);
      setOverview(ovRes.data?.data || null);
      if (rfRes.data?.data?.settings) {
        setSettingsForm((p) => ({ ...p, ...rfRes.data.data.settings }));
      }
      if (mode === 'activity') {
        const lRes = await apiClient.get('/transport/v2/activity-logs');
        setLogs(lRes.data?.data || []);
      }
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load transport dashboard');
    }
  }, [mode, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/transport/v2/settings', settingsForm);
      toast?.success('Transport governance settings saved cleanly.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not update transport settings');
    }
  };

  const kpis = overview?.kpis || {};

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'settings' ? 'Transport Governance & Safety Policy Settings'
                : mode === 'reports' ? 'Transport Analytics & Operational Reports'
                  : mode === 'notifications' ? 'Transport Alerts & Compliance Notifications'
                    : mode === 'activity' ? 'Transport Activity & Audit Ledger'
                      : 'Transport Management Overview'}
            </h1>
            <p className="text-sm text-slate-600">
              Live fleet inventory, route utilization, student & faculty capacity, document expiry compliance, fees & maintenance spend.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => navigate('/dashboard/chairman/transport/vehicles')} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium">
              Fleet Vehicles
            </button>
            <button onClick={() => navigate('/dashboard/chairman/transport/applications')} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium">
              Review Applications ({kpis.pending_applications ?? 0})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Fleet & Capacity</span><Globe className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.active_vehicles ?? 0} / {kpis.total_vehicles ?? 0}</div>
            <div className="text-xs text-slate-500 mt-1">
              {kpis.maintenance_vehicles ?? 0} In Maintenance · {kpis.available_capacity ?? 0} Seats Remaining
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Routes & Passengers</span><Users className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{(kpis.students_assigned || 0) + (kpis.faculty_assigned || 0)}</div>
            <div className="text-xs text-slate-500 mt-1">
              {kpis.students_assigned ?? 0} Students · {kpis.faculty_assigned ?? 0} Faculty · {kpis.total_active_routes ?? 0} Routes
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Transport Fees</span><DollarSign className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">₹{Number(kpis.transport_fee_collected || 0).toFixed(2)}</div>
            <div className="text-xs text-slate-500 mt-1">
              Pending: ₹{Number(kpis.transport_fee_pending || 0).toFixed(2)} · Billed: ₹{Number(kpis.transport_fee_billed || 0).toFixed(2)}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Alerts & Expenses</span><Bell className="w-4 h-4 text-red-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.expiring_or_expired_docs ?? 0} Doc Alerts</div>
            <div className="text-xs text-slate-500 mt-1">
              Fuel ₹{Number(kpis.fuel_cost_total || 0).toFixed(0)} · Maint ₹{Number(kpis.maintenance_cost_total || 0).toFixed(0)} · {kpis.open_complaints ?? 0} Open Complaints
            </div>
          </div>
        </div>

        {mode === 'settings' && (
          <form onSubmit={handleSaveSettings} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2"><Settings className="w-5 h-5 text-indigo-600" /> Institutional Safety & Fee Policies</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="text-sm block">
                <span className="font-medium text-slate-700">Expiry Alert Tier 1 (Days)</span>
                <input type="number" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.alert_days_tier_1}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, alert_days_tier_1: Number(e.target.value) }))} />
              </label>
              <label className="text-sm block">
                <span className="font-medium text-slate-700">Expiry Alert Tier 2 (Days)</span>
                <input type="number" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.alert_days_tier_2}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, alert_days_tier_2: Number(e.target.value) }))} />
              </label>
              <label className="text-sm block">
                <span className="font-medium text-slate-700">Critical Alert Tier 3 (Days)</span>
                <input type="number" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.alert_days_tier_3}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, alert_days_tier_3: Number(e.target.value) }))} />
              </label>
            </div>
            <div className="flex flex-wrap gap-6 text-sm text-slate-700">
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.enforce_valid_vehicle_docs)} onChange={(e) => setSettingsForm((p) => ({ ...p, enforce_valid_vehicle_docs: e.target.checked }))} /> Block Vehicle Assignment When Mandatory Docs Expired</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.enforce_valid_driver_licence)} onChange={(e) => setSettingsForm((p) => ({ ...p, enforce_valid_driver_licence: e.target.checked }))} /> Require Verified Driver & Valid Driving Licence</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.auto_generate_transport_fee)} onChange={(e) => setSettingsForm((p) => ({ ...p, auto_generate_transport_fee: e.target.checked }))} /> Auto-Link Fee Charge on Application Approval</label>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Save Settings</button>
          </form>
        )}

        {(mode === 'overview' || mode === 'notifications' || mode === 'reports') && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2"><Shield className="w-4 h-4 text-amber-600" /> Compliance & Expiry Alerts</h2>
              <div className="space-y-2 text-sm">
                {(overview?.doc_alerts || []).map((d) => (
                  <div key={d.id} className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex justify-between">
                    <span><strong>{d.registration_number}</strong> · {d.document_type}</span>
                    <span className="text-xs font-semibold text-red-700">{d.days_to_expiry < 0 ? `EXPIRED (${Math.abs(d.days_to_expiry)}d ago)` : `${d.days_to_expiry}d left`} · {d.verification_status}</span>
                  </div>
                ))}
                {!(overview?.doc_alerts || []).length && <div className="text-slate-500 text-sm py-4">Zero expiring vehicle documents right now.</div>}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-indigo-600" /> Recent Student Transport Requests</h2>
              <div className="space-y-2 text-sm">
                {(overview?.recent_applications || []).map((a) => (
                  <div key={a.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between">
                    <span><strong>{a.student_name}</strong> ({a.admission_number}) — {a.route_code}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">{a.status}</span>
                  </div>
                ))}
                {!(overview?.recent_applications || []).length && <div className="text-slate-500 text-sm py-4">No pending transport applications yet.</div>}
              </div>
            </div>
          </div>
        )}

        {mode === 'activity' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2"><FileCheck className="w-4 h-4 text-emerald-600" /> Transport Audit History</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="py-2 px-3">Timestamp</th>
                  <th className="py-2 px-3">Action</th>
                  <th className="py-2 px-3">Entity</th>
                  <th className="py-2 px-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 px-3 text-xs text-slate-500">{String(l.created_at || '').replace('T', ' ').slice(0, 19)}</td>
                    <td className="py-2 px-3 font-medium">{l.action}</td>
                    <td className="py-2 px-3">{l.entity_type}</td>
                    <td className="py-2 px-3 text-xs">{l.actor_email || 'System'}</td>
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
