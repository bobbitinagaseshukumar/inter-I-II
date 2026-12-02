import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building, Users, CheckSquare, DollarSign, Bell, Shield, Settings, FileCheck } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function HostelOverviewSettingsPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [settingsForm, setSettingsForm] = useState({
    is_hostel_module_enabled: false,
    enforce_gender_eligibility: true,
    require_parent_consent_for_outpass: true,
    auto_generate_hostel_fee: true,
    allow_student_transfer_request: true,
    privacy_hide_roommate_contact: true,
  });

  const loadAll = useCallback(async () => {
    try {
      const [ovRes, rfRes] = await Promise.all([
        apiClient.get('/hostel/v2/overview'),
        apiClient.get('/hostel/v2/reference-options'),
      ]);
      setOverview(ovRes.data?.data || null);
      if (rfRes.data?.data?.settings) {
        setSettingsForm((p) => ({ ...p, ...rfRes.data.data.settings }));
      }
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load hostel executive overview');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/hostel/v2/settings', settingsForm);
      toast?.success('Hostel governance policy settings saved.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save hostel settings');
    }
  };

  const kpis = overview?.kpis || {};
  const buildings = overview?.building_summary || [];

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'settings' ? 'Hostel & Accommodation Governance Settings'
                : mode === 'reports' ? 'Hostel Occupancy, Fee & Safety Reports'
                  : mode === 'notifications' ? 'Hostel Alerts, Consent & Expiry Notifications'
                    : mode === 'activity' ? 'Hostel Operations & Audit Trail'
                      : 'Hostel & Accommodation Overview'}
            </h1>
            <p className="text-sm text-slate-600">
              Configurable campus hostel infrastructure, bed inventory, outpass & parent consent safety gate, mess & billing oversight.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => navigate('/dashboard/chairman/hostel/buildings')} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium">
              Configure Hostels & Rooms
            </button>
            <button onClick={() => navigate('/dashboard/chairman/hostel/applications')} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium">
              Pending Apps ({kpis.pending_applications ?? 0})
            </button>
          </div>
        </div>

        {!settingsForm.is_hostel_module_enabled && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-amber-900">
              <strong className="font-semibold">Hostel Operations Currently Disabled by Institutional Default:</strong> No residential facility is marked live yet. Enable below once buildings, wardens, and safety gates are ready.
            </div>
            <button
              onClick={async () => {
                try {
                  await apiClient.put('/hostel/v2/settings', { ...settingsForm, is_hostel_module_enabled: true });
                  toast?.success('Hostel & Accommodation module enabled.');
                  loadAll();
                } catch (err) {
                  toast?.error(err.response?.data?.message || 'Could not enable hostel module');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold"
            >
              Enable Hostel Module
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Hostels & Rooms</span><Building className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.total_hostels ?? 0} Hostels</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.total_blocks ?? 0} Blocks · {kpis.total_rooms ?? 0} Rooms</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Bed Occupancy</span><Users className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.occupied_beds ?? 0} / {kpis.total_beds ?? 0}</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.occupancy_pct ?? 0}% Occupied · {kpis.available_beds ?? 0} Free</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Safety & Outpass Gate</span><Shield className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.active_or_pending_outpasses ?? 0} Outpasses</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.visitors_inside ?? 0} Visitors Inside · {kpis.open_safety_incidents ?? 0} Incidents</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Hostel Fee Collection</span><DollarSign className="w-4 h-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">₹{Number(kpis.hostel_fee_collected ?? 0).toLocaleString()}</div>
            <div className="text-xs text-slate-500 mt-1">Billed ₹{Number(kpis.hostel_fee_billed ?? 0).toLocaleString()} · Due ₹{Number(kpis.hostel_fee_pending ?? 0).toLocaleString()}</div>
          </div>
        </div>

        {(mode === 'overview' || mode === 'reports' || mode === 'notifications' || mode === 'activity') && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-lg font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-indigo-600" /> Configured Hostel Buildings & Live Capacity
            </h2>
            {buildings.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No hostel buildings configured yet. Add real residential buildings in Configure Hostels & Rooms when operational.
              </p>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="py-2 px-3">Code</th>
                    <th className="py-2 px-3">Hostel Building</th>
                    <th className="py-2 px-3">Eligibility</th>
                    <th className="py-2 px-3">Blocks / Rooms</th>
                    <th className="py-2 px-3">Beds (Occ / Free / Total)</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {buildings.map((h) => (
                    <tr key={h.id}>
                      <td className="py-2 px-3 font-mono text-xs">{h.hostel_code}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">{h.hostel_name}</td>
                      <td className="py-2 px-3 uppercase text-xs">{h.gender_eligibility}</td>
                      <td className="py-2 px-3">{h.blocks_count} / {h.rooms_count}</td>
                      <td className="py-2 px-3">{h.occupied_beds} / {h.available_beds} / {h.beds_count}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{h.operating_status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        <form onSubmit={handleSaveSettings} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Settings className="w-5 h-5 text-indigo-600" /> Institutional Hostel Rules & Governance Controls
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            {[
              ['is_hostel_module_enabled', 'Enable Campus Hostel & Accommodation Operations'],
              ['enforce_gender_eligibility', 'Strictly Enforce Gender Eligibility on Hostel Applications & Beds'],
              ['require_parent_consent_for_outpass', 'Require Parent Digital Consent Before Outpass Approval & Gate Exit'],
              ['auto_generate_hostel_fee', 'Auto-Link Allocated Hostel Room Charges to Canonical Fee Accounts'],
              ['allow_student_transfer_request', 'Allow Active Residents to Submit Room Transfer Requests'],
              ['privacy_hide_roommate_contact', 'Protect Roommate Personal Contact Details from Peers'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settingsForm[key])}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, [key]: e.target.checked }))}
                  className="rounded text-indigo-600"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <Bell className="w-3.5 h-3.5" /> Wardens: {kpis.active_wardens ?? 0} · Maintenance Tickets Open: {kpis.open_maintenance ?? 0}
            </span>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">
              Save Policy Settings
            </button>
          </div>
        </form>
      </div>
    </PageTransition>
  );
}
