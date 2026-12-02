import React, { useState, useEffect, useCallback } from 'react';
import { Shield, CheckSquare, FileCheck } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function InvMaintOpsSpecializedPage({ mode = 'maintenance' }) {
  const toast = useToast();
  const [assets, setAssets] = useState([]);
  const [locations, setLocations] = useState([]);
  const [ops, setOps] = useState({ maintenance: [], damage_lost: [], disposals: [], audits: [], warranties: [], stock_movements: [] });

  const [maintForm, setMaintForm] = useState({ asset_id: '', request_type: 'maintenance', description: '', priority: 'normal', estimated_cost: 500, create_expense_request: true });
  const [dlForm, setDlForm] = useState({ asset_id: '', report_type: 'damaged', last_known_location: '', description: '', repair_estimate: 0 });
  const [dispForm, setDispForm] = useState({ asset_id: '', reason: '', disposal_method: 'Scrap / Auction', scrap_value: 0 });
  const [auditForm, setAuditForm] = useState({ audit_title: '', location_id: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, asRes, opRes] = await Promise.all([
        apiClient.get('/inventory/v2/reference-options'),
        apiClient.get('/inventory/v2/assets'),
        apiClient.get('/inventory/v2/operations'),
      ]);
      const rf = rfRes.data?.data || { locations: [] };
      const asList = asRes.data?.data || [];
      setLocations(rf.locations || []);
      setAssets(asList);
      setOps(opRes.data?.data || { maintenance: [], damage_lost: [], disposals: [], audits: [], warranties: [], stock_movements: [] });
      const firstA = asList[0]?.id || '';
      setMaintForm((p) => ({ ...p, asset_id: p.asset_id || firstA }));
      setDlForm((p) => ({ ...p, asset_id: p.asset_id || firstA }));
      setDispForm((p) => ({ ...p, asset_id: p.asset_id || firstA }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load maintenance, warranty & audit data');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitMaint = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/maintenance', maintForm);
      toast?.success('Asset maintenance logged cleanly.');
      setMaintForm((p) => ({ ...p, description: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to log maintenance');
    }
  };

  const completeMaint = async (id) => {
    try {
      await apiClient.patch(`/inventory/v2/maintenance/${id}/status`, { status: 'completed' });
      toast?.success('Asset restored to available status.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not complete maintenance');
    }
  };

  const submitDamageLost = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/damage-lost', dlForm);
      toast?.success(`Asset reported ${dlForm.report_type}.`);
      setDlForm((p) => ({ ...p, description: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to file damage/lost report');
    }
  };

  const submitDisposal = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/disposals', dispForm);
      toast?.success('Asset write-off / disposal requested.');
      setDispForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Disposal submission failed');
    }
  };

  const completeDisposal = async (id) => {
    try {
      await apiClient.patch(`/inventory/v2/disposals/${id}/decision`, { status: 'completed' });
      toast?.success('Asset disposal finalized.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not finalize disposal');
    }
  };

  const startAudit = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/audits', { ...auditForm, location_id: auditForm.location_id || null });
      toast?.success('Physical asset verification audit initialized!');
      setAuditForm({ audit_title: '', location_id: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not start audit');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-6 h-6 text-indigo-600" />
            Warranty, Maintenance, Damage/Lost, Disposal, Physical Audits & Domain Assets ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            Track Lab Equipment, IT Hardware, Furniture, Sports, Library & Hostel assets through repair, physical verification & approved disposal.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={submitMaint} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Schedule Maintenance / Repair</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={maintForm.asset_id} onChange={(e) => setMaintForm({ ...maintForm, asset_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Asset</option>
                {assets.map((a) => <option key={a.id} value={a.id}>{a.asset_code} - {a.asset_name}</option>)}
              </select>
              <select value={maintForm.request_type} onChange={(e) => setMaintForm({ ...maintForm, request_type: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="maintenance">Preventive Maintenance</option>
                <option value="repair">Breakdown Repair</option>
              </select>
              <input required placeholder="Repair Details" value={maintForm.description} onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input type="number" min="0" placeholder="Estimated Cost ₹" value={maintForm.estimated_cost} onChange={(e) => setMaintForm({ ...maintForm, estimated_cost: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Create Maintenance Ticket</button>
          </form>

          <form onSubmit={submitDamageLost} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Report Damaged / Missing / Lost Asset</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={dlForm.asset_id} onChange={(e) => setDlForm({ ...dlForm, asset_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Asset</option>
                {assets.map((a) => <option key={a.id} value={a.id}>{a.asset_code} - {a.asset_name}</option>)}
              </select>
              <select value={dlForm.report_type} onChange={(e) => setDlForm({ ...dlForm, report_type: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="damaged">Damaged</option>
                <option value="lost">Lost / Missing</option>
              </select>
              <input required placeholder="Incident Description" value={dlForm.description} onChange={(e) => setDlForm({ ...dlForm, description: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-rose-600 text-white rounded-lg text-sm font-medium">Submit Damage/Lost Report</button>
          </form>

          <form onSubmit={submitDisposal} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Request Asset Disposal / Scrap Write-Off</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={dispForm.asset_id} onChange={(e) => setDispForm({ ...dispForm, asset_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Asset</option>
                {assets.map((a) => <option key={a.id} value={a.id}>{a.asset_code} - {a.asset_name}</option>)}
              </select>
              <input required placeholder="Reason (Obsolete / Unrepairable)" value={dispForm.reason} onChange={(e) => setDispForm({ ...dispForm, reason: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium">Submit Disposal Request</button>
          </form>

          <form onSubmit={startAudit} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Initialize Physical Stock & Asset Audit</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Audit Title (e.g. Q4 Lab Verification)" value={auditForm.audit_title} onChange={(e) => setAuditForm({ ...auditForm, audit_title: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={auditForm.location_id} onChange={(e) => setAuditForm({ ...auditForm, location_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">All Campus Locations</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.location_name}</option>)}
              </select>
            </div>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium">Start Physical Audit</button>
          </form>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><CheckSquare className="w-4 h-4 text-indigo-600" /> Maintenance & Disposal Worklist</h2>
            <ul className="divide-y divide-slate-100 text-sm">
              {ops.maintenance.map((m) => (
                <li key={m.id} className="py-2 flex justify-between items-center gap-2">
                  <span className="text-xs"><strong>{m.ticket_number}</strong> ({m.asset_code}) · {m.status}</span>
                  {m.status !== 'completed' && <button onClick={() => completeMaint(m.id)} className="px-2 py-1 bg-emerald-600 text-white rounded text-xs">Complete</button>}
                </li>
              ))}
              {ops.disposals.map((d) => (
                <li key={d.id} className="py-2 flex justify-between items-center gap-2">
                  <span className="text-xs"><strong>{d.disposal_number}</strong> ({d.asset_code}) · {d.status}</span>
                  {d.status === 'pending_approval' && <button onClick={() => completeDisposal(d.id)} className="px-2 py-1 bg-amber-600 text-white rounded text-xs">Finalize Write-Off</button>}
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><FileCheck className="w-4 h-4 text-emerald-600" /> Active Warranties & Physical Audits</h2>
            <ul className="divide-y divide-slate-100 text-xs">
              {ops.warranties.slice(0, 10).map((w) => (
                <li key={w.id} className="py-2 flex justify-between">
                  <span>{w.asset_code} - {w.asset_name}</span>
                  <span className={w.days_left <= 30 ? 'text-rose-600 font-semibold' : 'text-slate-600'}>Ends {String(w.warranty_end_date).slice(0, 10)} ({w.days_left}d left)</span>
                </li>
              ))}
              {ops.audits.map((a) => (
                <li key={a.id} className="py-2 flex justify-between">
                  <span>Audit <strong>{a.audit_code}</strong>: {a.audit_title}</span>
                  <span>Found {a.found_count}/{a.expected_count} · {a.status}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
