import React, { useState, useEffect, useCallback } from 'react';
import { Layers, DollarSign, FileText, Wrench } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalInventoryWorkspace({ role = 'faculty' }) {
  const toast = useToast();
  const [assets, setAssets] = useState([]);
  const [prs, setPrs] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [mineOnly, setMineOnly] = useState(role === 'faculty');
  const [prForm, setPrForm] = useState({ item_name: '', quantity: 2, estimated_unit_cost: 500, reason: '' });
  const [maintForm, setMaintForm] = useState({ asset_id: '', request_type: 'repair', priority: 'medium', description: '' });

  const loadAll = useCallback(async () => {
    try {
      if (role === 'accountant') {
        const iRes = await apiClient.get('/inventory/v2/invoices');
        setInvoices(iRes.data?.data || []);
        return;
      }
      const asRes = await apiClient.get('/inventory/v2/assets', {
        params: mineOnly ? { mineOnly: 'true' } : {},
      });
      const asList = asRes.data?.data || [];
      setAssets(asList);
      setMaintForm((p) => ({ ...p, asset_id: p.asset_id || asList[0]?.id || '' }));
      if (role !== 'student') {
        const prRes = await apiClient.get('/inventory/v2/purchase-requests');
        setPrs(prRes.data?.data || []);
      }
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load inventory portal');
    }
  }, [role, mineOnly, toast]);

  const submitMaint = async (e) => {
    e.preventDefault();
    if (!maintForm.asset_id) return;
    try {
      await apiClient.post('/inventory/v2/maintenance', { ...maintForm, estimated_cost: 0 });
      toast?.success('Maintenance request submitted to Inventory Operations.');
      setMaintForm((p) => ({ ...p, description: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not submit maintenance request');
    }
  };

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitPR = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/purchase-requests', prForm);
      toast?.success('Department purchase request submitted!');
      setPrForm({ item_name: '', quantity: 2, estimated_unit_cost: 500, reason: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to submit requisition');
    }
  };

  if (role === 'accountant') {
    return (
      <PageTransition>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <DollarSign className="w-6 h-6 text-indigo-600" /> Accountant Asset Invoices & Expense Integration
            </h1>
            <p className="text-sm text-slate-600">Vendor procurement invoices synchronized directly with institutional Expense Management.</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr><th className="py-2 px-3">Invoice #</th><th className="py-2 px-3">Vendor</th><th className="py-2 px-3">Total ₹</th><th className="py-2 px-3">Expense Link</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2 px-3 font-mono text-xs">{inv.invoice_number}</td>
                    <td className="py-2 px-3">{inv.vendor_name}</td>
                    <td className="py-2 px-3 font-semibold">₹{inv.total_amount}</td>
                    <td className="py-2 px-3">{inv.expense_request_number || 'Direct'} ({inv.payment_status})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-6 h-6 text-indigo-600" /> Inventory & Asset Portal ({role.replaceAll('_', ' ')})
          </h1>
          <p className="text-sm text-slate-600">
            View assigned lab/office equipment, QR tags & submit department purchase requisitions (purchase cost redacted for students).
          </p>
        </div>

        {role !== 'student' && (
          <form onSubmit={submitPR} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3 items-center text-sm">
            <input required placeholder="Item / Lab Equipment" value={prForm.item_name} onChange={(e) => setPrForm({ ...prForm, item_name: e.target.value })} className="border rounded-lg px-3 py-2" />
            <input required type="number" min="1" placeholder="Qty" value={prForm.quantity} onChange={(e) => setPrForm({ ...prForm, quantity: e.target.value })} className="border rounded-lg px-3 py-2" />
            <input required type="number" min="0" placeholder="Est Unit Cost ₹" value={prForm.estimated_unit_cost} onChange={(e) => setPrForm({ ...prForm, estimated_unit_cost: e.target.value })} className="border rounded-lg px-3 py-2" />
            <input required placeholder="Department Justification" value={prForm.reason} onChange={(e) => setPrForm({ ...prForm, reason: e.target.value })} className="border rounded-lg px-3 py-2" />
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium">Request Purchase</button>
          </form>
        )}

        {role !== 'student' && (
          <form onSubmit={submitMaint} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3 items-center text-sm">
            <div className="md:col-span-5 font-semibold text-slate-900 flex items-center gap-2"><Wrench className="w-4 h-4 text-amber-600" /> Report Asset Fault / Request Maintenance</div>
            <select required value={maintForm.asset_id} onChange={(e) => setMaintForm({ ...maintForm, asset_id: e.target.value })} className="border rounded-lg px-3 py-2 md:col-span-2">
              <option value="">Select Asset *</option>
              {assets.map((a) => <option key={a.id} value={a.id}>{a.asset_code} — {a.asset_name}</option>)}
            </select>
            <select value={maintForm.priority} onChange={(e) => setMaintForm({ ...maintForm, priority: e.target.value })} className="border rounded-lg px-3 py-2">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <input required placeholder="Describe fault / issue *" value={maintForm.description} onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })} className="border rounded-lg px-3 py-2" />
            <button type="submit" className="px-4 py-2 bg-amber-600 text-white rounded-lg font-medium">Request Maintenance</button>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><FileText className="w-4 h-4 text-emerald-600" /> Campus / Department Assets ({assets.length})</h2>
            {role !== 'student' && (
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /> Show My Assigned Assets Only
              </label>
            )}
          </div>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr><th className="py-2 px-3">Code / QR</th><th className="py-2 px-3">Asset</th><th className="py-2 px-3">Category / Location</th><th className="py-2 px-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assets.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 px-3 font-mono text-xs">{a.asset_code} / {a.qr_identifier}</td>
                  <td className="py-2 px-3 font-medium">{a.asset_name}</td>
                  <td className="py-2 px-3 text-xs">{a.category_name} · {a.location_name || a.department_name || 'Central Store'}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{a.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {prs.length > 0 && (
            <div className="text-xs text-slate-600 mt-3">
              Department Requisitions Tracked: {prs.length}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
