import React, { useState, useEffect, useCallback } from 'react';
import { Wallet, Shield, Megaphone } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function HostelMessFeesSafetyPage({ mode = 'mess' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ hostels: [], academic_years: [], rooms: [] });
  const [messData, setMessData] = useState({ facilities: [], menus: [], feedback: [] });
  const [safetyData, setSafetyData] = useState({ maintenance: [], complaints: [], incidents: [], discipline: [] });
  const [feeConfigs, setFeeConfigs] = useState([]);

  const [facForm, setFacForm] = useState({ mess_code: '', mess_name: '', hostel_id: '', location: '', capacity: 150 });
  const [menuForm, setMenuForm] = useState({ mess_id: '', meal_type: 'breakfast', menu_items: '', dietary_tags: 'Vegetarian / Balanced' });
  const [feeForm, setFeeForm] = useState({ academic_year_id: '', hostel_id: '', room_type: 'double', annual_fee_amount: 45000, security_deposit: 5000, mess_fee_amount: 24000, payment_frequency: 'annual' });
  const [maintForm, setMaintForm] = useState({ hostel_id: '', issue_category: 'Plumbing', description: '', priority: 'normal', estimated_cost: 0, create_expense_request: true });
  const [incForm, setIncForm] = useState({ hostel_id: '', location_detail: '', incident_type: 'Medical Emergency', severity: 'high', description: '', immediate_action: '', notify_parents: true });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, msRes, sfRes, fcRes] = await Promise.all([
        apiClient.get('/hostel/v2/reference-options'),
        apiClient.get('/hostel/v2/mess'),
        apiClient.get('/hostel/v2/maintenance-safety'),
        apiClient.get('/hostel/v2/fee-configs'),
      ]);
      const rf = rfRes.data?.data || { hostels: [], academic_years: [] };
      const ms = msRes.data?.data || { facilities: [], menus: [], feedback: [] };
      setRefs(rf);
      setMessData(ms);
      setSafetyData(sfRes.data?.data || { maintenance: [], complaints: [], incidents: [], discipline: [] });
      setFeeConfigs(fcRes.data?.data || []);
      const firstH = rf.hostels?.[0]?.id || '';
      const curAy = rf.academic_years?.find((a) => a.is_current)?.id || rf.academic_years?.[0]?.id || '';
      setFacForm((p) => ({ ...p, hostel_id: p.hostel_id || firstH }));
      setMenuForm((p) => ({ ...p, mess_id: p.mess_id || ms.facilities?.[0]?.id || '' }));
      setFeeForm((p) => ({ ...p, hostel_id: p.hostel_id || firstH, academic_year_id: p.academic_year_id || curAy }));
      setMaintForm((p) => ({ ...p, hostel_id: p.hostel_id || firstH }));
      setIncForm((p) => ({ ...p, hostel_id: p.hostel_id || firstH }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load mess, fees & safety data');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitFacility = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/mess/facilities', { ...facForm, hostel_id: facForm.hostel_id || null });
      toast?.success('Mess / Dining hall saved.');
      setFacForm((p) => ({ ...p, mess_code: '', mess_name: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save mess facility');
    }
  };

  const submitMenu = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/mess/menus', menuForm);
      toast?.success('Mess menu published cleanly.');
      setMenuForm((p) => ({ ...p, menu_items: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to publish menu');
    }
  };

  const submitFeeConfig = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/fee-configs', { ...feeForm, academic_year_id: feeForm.academic_year_id || null, hostel_id: feeForm.hostel_id || null });
      toast?.success('Hostel fee tariff configured.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save fee config');
    }
  };

  const submitMaintenance = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/maintenance', maintForm);
      toast?.success('Maintenance ticket & expense request submitted.');
      setMaintForm((p) => ({ ...p, description: '', estimated_cost: 0 }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not log maintenance');
    }
  };

  const submitIncident = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/incidents', incForm);
      toast?.success('Safety emergency / incident logged cleanly.');
      setIncForm((p) => ({ ...p, description: '', immediate_action: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not record incident');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="w-6 h-6 text-indigo-600" />
            Hostel Mess, Fee Tariffs, Maintenance, Complaints & Safety ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            Dining halls, daily menu schedules, hostel fee configuration (Fee module sync), maintenance-to-expense pipeline & restricted discipline logs.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={submitFacility} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Configure Mess / Dining Hall</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Mess Code (e.g. MESS-A)" value={facForm.mess_code} onChange={(e) => setFacForm({ ...facForm, mess_code: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Mess Name" value={facForm.mess_name} onChange={(e) => setFacForm({ ...facForm, mess_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={facForm.hostel_id} onChange={(e) => setFacForm({ ...facForm, hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Central / Any Hostel</option>
                {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_name}</option>)}
              </select>
              <input type="number" min="10" value={facForm.capacity} onChange={(e) => setFacForm({ ...facForm, capacity: e.target.value })} placeholder="Seating Capacity" className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Save Mess Facility</button>
          </form>

          <form onSubmit={submitMenu} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Publish Daily Meal Menu</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={menuForm.mess_id} onChange={(e) => setMenuForm({ ...menuForm, mess_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Mess</option>
                {messData.facilities?.map((f) => <option key={f.id} value={f.id}>{f.mess_name}</option>)}
              </select>
              <select value={menuForm.meal_type} onChange={(e) => setMenuForm({ ...menuForm, meal_type: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="snacks">Evening Snacks</option>
                <option value="dinner">Dinner</option>
                <option value="special">Special Meal</option>
              </select>
              <input required placeholder="Menu Items (e.g. Idli, Sambar, Coffee)" value={menuForm.menu_items} onChange={(e) => setMenuForm({ ...menuForm, menu_items: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium">Publish Menu</button>
          </form>

          <form onSubmit={submitFeeConfig} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Configure Hostel & Mess Fee Structure</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select value={feeForm.hostel_id} onChange={(e) => setFeeForm({ ...feeForm, hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">All Hostels</option>
                {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_name}</option>)}
              </select>
              <select value={feeForm.room_type} onChange={(e) => setFeeForm({ ...feeForm, room_type: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="single">Single</option>
                <option value="double">Double</option>
                <option value="three_sharing">Three Sharing</option>
                <option value="four_sharing">Four Sharing</option>
                <option value="dormitory">Dormitory</option>
              </select>
              <input type="number" min="0" value={feeForm.annual_fee_amount} onChange={(e) => setFeeForm({ ...feeForm, annual_fee_amount: e.target.value })} placeholder="Annual Hostel Fee ₹" className="border rounded-lg px-3 py-2" />
              <input type="number" min="0" value={feeForm.mess_fee_amount} onChange={(e) => setFeeForm({ ...feeForm, mess_fee_amount: e.target.value })} placeholder="Mess Fee ₹" className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded-lg text-sm font-medium">Save Fee Configuration</button>
            <div className="text-xs text-slate-600 pt-1">
              {feeConfigs.map((fc) => <div key={fc.id}>{fc.hostel_name || 'All'} ({fc.room_type}): Room ₹{fc.annual_fee_amount} + Mess ₹{fc.mess_fee_amount}</div>)}
            </div>
          </form>

          <form onSubmit={submitMaintenance} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Log Hostel Maintenance (Expense-Linked)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={maintForm.hostel_id} onChange={(e) => setMaintForm({ ...maintForm, hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Hostel</option>
                {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_name}</option>)}
              </select>
              <input required placeholder="Category (Electrical/Plumbing)" value={maintForm.issue_category} onChange={(e) => setMaintForm({ ...maintForm, issue_category: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Issue Description" value={maintForm.description} onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input type="number" min="0" placeholder="Estimated Repair Cost ₹" value={maintForm.estimated_cost} onChange={(e) => setMaintForm({ ...maintForm, estimated_cost: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium">Create Maintenance Ticket</button>
          </form>
        </div>

        <form onSubmit={submitIncident} className="bg-white rounded-xl border border-rose-200 p-5 shadow-sm space-y-3">
          <h2 className="font-semibold text-rose-900 flex items-center gap-2"><Shield className="w-4 h-4" /> Safety & Emergency Incident Escalation</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <select required value={incForm.hostel_id} onChange={(e) => setIncForm({ ...incForm, hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
              <option value="">Hostel</option>
              {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_name}</option>)}
            </select>
            <input required placeholder="Incident Type (Medical / Security)" value={incForm.incident_type} onChange={(e) => setIncForm({ ...incForm, incident_type: e.target.value })} className="border rounded-lg px-3 py-2" />
            <select value={incForm.severity} onChange={(e) => setIncForm({ ...incForm, severity: e.target.value })} className="border rounded-lg px-3 py-2">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <input required placeholder="Incident Description" value={incForm.description} onChange={(e) => setIncForm({ ...incForm, description: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-3" />
          </div>
          <button type="submit" className="px-4 py-2 bg-rose-600 text-white rounded-lg text-sm font-medium">Record Emergency Incident</button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><Megaphone className="w-4 h-4 text-indigo-600" /> Maintenance Tickets, Mess Feedback & Safety Incidents</h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-sm">
            <div>
              <h3 className="font-semibold text-slate-700 mb-2">Maintenance ({safetyData.maintenance.length})</h3>
              <ul className="space-y-1.5">
                {safetyData.maintenance.slice(0, 8).map((m) => (
                  <li key={m.id} className="p-2 bg-slate-50 rounded border border-slate-100 text-xs">
                    <span className="font-mono">{m.ticket_number}</span> · {m.issue_category} (₹{m.estimated_cost}) {m.expense_request_number ? `· ${m.expense_request_number}` : ''}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-slate-700 mb-2">Menus & Feedback ({messData.menus.length})</h3>
              <ul className="space-y-1.5">
                {messData.menus.slice(0, 6).map((m) => (
                  <li key={m.id} className="p-2 bg-slate-50 rounded border border-slate-100 text-xs">
                    <strong>{m.mess_name} ({m.meal_type}):</strong> {m.menu_items}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-slate-700 mb-2">Complaints ({safetyData.complaints.length}) & Incidents ({safetyData.incidents.length})</h3>
              <ul className="space-y-1.5">
                {safetyData.incidents.slice(0, 6).map((i) => (
                  <li key={i.id} className="p-2 bg-rose-50 rounded border border-rose-100 text-xs">
                    <strong>{i.incident_number} [{i.severity}]:</strong> {i.description}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
