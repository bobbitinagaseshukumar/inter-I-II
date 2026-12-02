import React, { useState, useEffect, useCallback } from 'react';
import { Globe, PlusCircle, FileCheck, Shield } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function TransVehiclesDocsPage({ mode = 'vehicles' }) {
  const toast = useToast();
  const [vehicles, setVehicles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [docs, setDocs] = useState([]);
  const [vehForm, setVehForm] = useState({
    registration_number: '', vehicle_name: '', category_id: '', vehicle_type: 'College Bus',
    manufacturer: '', model: '', seating_capacity: 50, reserved_seats: 2, fuel_type: 'Diesel', status: 'available',
  });
  const [catForm, setCatForm] = useState({ code: '', name: '', default_capacity: 40, description: '' });
  const [docForm, setDocForm] = useState({
    vehicle_id: '', document_type: 'Insurance', document_number: '', expiry_date: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
    file_url: '', is_mandatory: true,
  });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, vRes, dRes] = await Promise.all([
        apiClient.get('/transport/v2/reference-options'),
        apiClient.get('/transport/v2/vehicles'),
        apiClient.get('/transport/v2/documents'),
      ]);
      const rf = rfRes.data?.data || {};
      const vList = vRes.data?.data || [];
      setCategories(rf.vehicle_categories || []);
      setVehicles(vList);
      setDocs(dRes.data?.data || []);
      setVehForm((p) => ({ ...p, category_id: p.category_id || rf.vehicle_categories?.[0]?.id || '' }));
      setDocForm((p) => ({ ...p, vehicle_id: p.vehicle_id || vList[0]?.id || '' }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load fleet vehicles');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/vehicles', {
        ...vehForm,
        seating_capacity: Number(vehForm.seating_capacity),
        reserved_seats: Number(vehForm.reserved_seats || 0),
        category_id: vehForm.category_id || null,
      });
      toast?.success('Vehicle saved to fleet registry.');
      setVehForm((p) => ({ ...p, registration_number: '', vehicle_name: '', model: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not register vehicle');
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/categories', { ...catForm, default_capacity: Number(catForm.default_capacity) });
      toast?.success('Vehicle category saved.');
      setCatForm({ code: '', name: '', default_capacity: 40, description: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save category');
    }
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/transport/v2/documents', docForm);
      toast?.success('Vehicle document uploaded cleanly (verification required before clearance).');
      setDocForm((p) => ({ ...p, document_number: '', file_url: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not upload document');
    }
  };

  const handleVerifyDoc = async (docId, verification_status) => {
    try {
      await apiClient.patch(`/transport/v2/documents/${docId}/verify`, { verification_status });
      toast?.success(`Document marked ${verification_status}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Verification failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === 'add-vehicle' ? 'Register New Fleet Vehicle'
              : mode === 'categories' ? 'Configurable Vehicle Categories'
                : mode === 'documents' ? 'Vehicle Compliance Documents & Renewals'
                  : mode === 'fitness' ? 'Vehicle Fitness, Insurance & Expiry Alerts'
                    : 'College Fleet Vehicle Management'}
          </h1>
          <p className="text-sm text-slate-600">Unique registration checks, capacity limits, document renewal history & mandatory verification gating.</p>
        </div>

        {(mode === 'vehicles' || mode === 'add-vehicle') && (
          <form onSubmit={handleSaveVehicle} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2"><PlusCircle className="w-4 h-4 text-indigo-600" /> Register Vehicle</h2>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <input required placeholder="Reg No (e.g. TS09UB1021) *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={vehForm.registration_number}
                onChange={(e) => setVehForm((p) => ({ ...p, registration_number: e.target.value }))} />
              <input required placeholder="Vehicle Name (e.g. Bus-01) *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={vehForm.vehicle_name}
                onChange={(e) => setVehForm((p) => ({ ...p, vehicle_name: e.target.value }))} />
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={vehForm.category_id}
                onChange={(e) => setVehForm((p) => ({ ...p, category_id: e.target.value }))}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input required type="number" min="4" placeholder="Seating Capacity" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={vehForm.seating_capacity}
                onChange={(e) => setVehForm((p) => ({ ...p, seating_capacity: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Add Vehicle</button>
            </div>
          </form>
        )}

        {mode === 'categories' && (
          <div className="space-y-4">
            <form onSubmit={handleSaveCategory} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
              <input required placeholder="Code *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={catForm.code}
                onChange={(e) => setCatForm((p) => ({ ...p, code: e.target.value }))} />
              <input required placeholder="Category Name *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={catForm.name}
                onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))} />
              <input required type="number" min="2" placeholder="Default Capacity" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={catForm.default_capacity}
                onChange={(e) => setCatForm((p) => ({ ...p, default_capacity: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Save Category</button>
            </form>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {categories.map((c) => (
                <div key={c.id} className="bg-white p-4 rounded-xl border border-slate-200 text-sm">
                  <div className="font-semibold text-slate-900">{c.name} ({c.code})</div>
                  <div className="text-xs text-slate-500">Default Capacity: {c.default_capacity} seats</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(mode === 'documents' || mode === 'fitness') && (
          <div className="space-y-4">
            <form onSubmit={handleUploadDoc} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={docForm.vehicle_id}
                onChange={(e) => setDocForm((p) => ({ ...p, vehicle_id: e.target.value }))}>
                <option value="">Select Vehicle *</option>
                {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number} ({v.vehicle_name})</option>)}
              </select>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={docForm.document_type}
                onChange={(e) => setDocForm((p) => ({ ...p, document_type: e.target.value }))}>
                <option value="Insurance">Insurance</option>
                <option value="Fitness Certificate">Fitness Certificate</option>
                <option value="Permit">Permit</option>
                <option value="RC">RC</option>
                <option value="PUC">PUC</option>
                <option value="Tax Document">Tax Document</option>
              </select>
              <input placeholder="Doc / Policy No" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={docForm.document_number}
                onChange={(e) => setDocForm((p) => ({ ...p, document_number: e.target.value }))} />
              <input required type="date" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={docForm.expiry_date}
                onChange={(e) => setDocForm((p) => ({ ...p, expiry_date: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold">Upload Renewal</button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="py-2 px-3">Vehicle</th>
                    <th className="py-2 px-3">Document Type / No</th>
                    <th className="py-2 px-3">Expiry / Alert</th>
                    <th className="py-2 px-3">Ver</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {docs.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2 px-3 font-medium">{d.registration_number}</td>
                      <td className="py-2 px-3">{d.document_type} <span className="text-xs text-slate-500">{d.document_number || ''}</span></td>
                      <td className="py-2 px-3 text-xs">{String(d.expiry_date || '').slice(0, 10)} · <span className="font-semibold">{d.alert_tier}</span></td>
                      <td className="py-2 px-3 text-xs">v{d.version_number}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{d.verification_status}</span></td>
                      <td className="py-2 px-3 flex gap-1">
                        {d.verification_status === 'pending' && (
                          <>
                            <button onClick={() => handleVerifyDoc(d.id, 'verified')} className="px-2 py-0.5 rounded bg-emerald-600 text-white text-xs">Verify</button>
                            <button onClick={() => handleVerifyDoc(d.id, 'rejected')} className="px-2 py-0.5 rounded bg-red-600 text-white text-xs">Reject</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2"><Globe className="w-4 h-4 text-slate-600" /> Fleet Registry ({vehicles.length})</h2>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="py-2 px-3">Registration / Name</th>
                <th className="py-2 px-3">Category / Fuel</th>
                <th className="py-2 px-3">Capacity (Remaining)</th>
                <th className="py-2 px-3">Assigned Route</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vehicles.map((v) => (
                <tr key={v.id}>
                  <td className="py-2 px-3 font-medium">{v.registration_number} <div className="text-xs text-slate-500">{v.vehicle_name}</div></td>
                  <td className="py-2 px-3">{v.category_name || v.vehicle_type} · {v.fuel_type}</td>
                  <td className="py-2 px-3 font-semibold">{v.seating_capacity} ({v.remaining_capacity} free)</td>
                  <td className="py-2 px-3 text-slate-600">{v.assigned_route_name ? `${v.assigned_route_code} — ${v.assigned_route_name}` : 'Unassigned'}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-700">{v.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PageTransition>
  );
}
