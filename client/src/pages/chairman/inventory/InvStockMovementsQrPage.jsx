import React, { useState, useEffect, useCallback } from 'react';
import { Layers, CheckSquare, FileText } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function InvStockMovementsQrPage({ mode = 'stock' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ categories: [], locations: [], departments: [] });
  const [stockItems, setStockItems] = useState([]);
  const [assets, setAssets] = useState([]);

  const [stockForm, setStockForm] = useState({ sku: '', item_name: '', category_id: '', unit_of_measure: 'Reams', initial_quantity: 20, minimum_stock: 5, unit_cost: 250, location_id: '' });
  const [moveForm, setMoveForm] = useState({ stock_item_id: '', movement_type: 'issue', quantity: 1, department_id: '', item_condition: 'usable', remarks: '' });
  const [assignForm, setAssignForm] = useState({ asset_id: '', department_id: '', location_id: '', assigned_to_user_id: '', condition_at_issue: 'Good' });
  const [transferForm, setTransferForm] = useState({ asset_id: '', to_location_id: '', reason: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, stRes, asRes] = await Promise.all([
        apiClient.get('/inventory/v2/reference-options'),
        apiClient.get('/inventory/v2/stock'),
        apiClient.get('/inventory/v2/assets'),
      ]);
      const rf = rfRes.data?.data || { categories: [], locations: [], departments: [] };
      const st = stRes.data?.data || [];
      const as = asRes.data?.data || [];
      setRefs(rf);
      setStockItems(st);
      setAssets(as);
      setStockForm((p) => ({ ...p, category_id: p.category_id || rf.categories?.[0]?.id || '', location_id: p.location_id || rf.locations?.[0]?.id || '' }));
      setMoveForm((p) => ({ ...p, stock_item_id: p.stock_item_id || st[0]?.id || '' }));
      setAssignForm((p) => ({ ...p, asset_id: p.asset_id || as[0]?.id || '', location_id: p.location_id || rf.locations?.[0]?.id || '' }));
      setTransferForm((p) => ({ ...p, asset_id: p.asset_id || as[0]?.id || '', to_location_id: p.to_location_id || rf.locations?.[0]?.id || '' }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load stock & asset movements');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitStockItem = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/stock', { ...stockForm, category_id: stockForm.category_id || null, location_id: stockForm.location_id || null });
      toast?.success('Stock catalog item added cleanly.');
      setStockForm((p) => ({ ...p, sku: '', item_name: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to add stock item');
    }
  };

  const submitMovement = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/stock/movements', { ...moveForm, department_id: moveForm.department_id || null });
      toast?.success('Stock ledger movement recorded cleanly.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Stock movement rejected');
    }
  };

  const submitAssignAsset = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/assets/assign', {
        ...assignForm,
        department_id: assignForm.department_id || null,
        location_id: assignForm.location_id || null,
        assigned_to_user_id: assignForm.assigned_to_user_id || null,
      });
      toast?.success('Asset custody assigned cleanly.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Asset assignment blocked');
    }
  };

  const submitTransferAsset = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/assets/transfer', transferForm);
      toast?.success('Asset transferred to target campus location.');
      setTransferForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Asset transfer failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-6 h-6 text-indigo-600" />
            Stock Ledger, Consumable Issues, Asset Assignments, Transfers & QR Labels ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            Atomic stock receipt/issue/return with negative-stock prevention, custody checkout & unique QR/barcode print registry.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={submitStockItem} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Create Consumable / Stock SKU</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <input required placeholder="SKU Code" value={stockForm.sku} onChange={(e) => setStockForm({ ...stockForm, sku: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Item Name" value={stockForm.item_name} onChange={(e) => setStockForm({ ...stockForm, item_name: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-2" />
              <input type="number" min="0" placeholder="Opening Qty" value={stockForm.initial_quantity} onChange={(e) => setStockForm({ ...stockForm, initial_quantity: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input type="number" min="0" placeholder="Min Threshold" value={stockForm.minimum_stock} onChange={(e) => setStockForm({ ...stockForm, minimum_stock: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input type="number" min="0" placeholder="Unit Cost ₹" value={stockForm.unit_cost} onChange={(e) => setStockForm({ ...stockForm, unit_cost: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Create Stock SKU</button>
          </form>

          <form onSubmit={submitMovement} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Record Stock Receipt / Issue / Return</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={moveForm.stock_item_id} onChange={(e) => setMoveForm({ ...moveForm, stock_item_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Stock SKU</option>
                {stockItems.map((s) => <option key={s.id} value={s.id}>{s.sku} - {s.item_name} (Avail: {s.current_quantity})</option>)}
              </select>
              <select value={moveForm.movement_type} onChange={(e) => setMoveForm({ ...moveForm, movement_type: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="receipt">Stock Receipt (+)</option>
                <option value="issue">Issue / Dispatch (-)</option>
                <option value="return">Stock Return</option>
                <option value="transfer">Internal Transfer</option>
              </select>
              <input required type="number" min="0.01" step="0.01" value={moveForm.quantity} onChange={(e) => setMoveForm({ ...moveForm, quantity: e.target.value })} placeholder="Quantity" className="border rounded-lg px-3 py-2" />
              <select value={moveForm.item_condition} onChange={(e) => setMoveForm({ ...moveForm, item_condition: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="usable">Condition: Usable</option>
                <option value="consumed">Condition: Consumed</option>
                <option value="damaged">Condition: Damaged</option>
              </select>
            </div>
            <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium">Post Stock Movement</button>
          </form>

          <form onSubmit={submitAssignAsset} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Assign Fixed Asset Custody</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={assignForm.asset_id} onChange={(e) => setAssignForm({ ...assignForm, asset_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Available Asset</option>
                {assets.filter((a) => a.status === 'available').map((a) => <option key={a.id} value={a.id}>{a.asset_code} - {a.asset_name}</option>)}
              </select>
              <select value={assignForm.department_id} onChange={(e) => setAssignForm({ ...assignForm, department_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Target Department</option>
                {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <input placeholder="Custodian User UUID (Optional)" value={assignForm.assigned_to_user_id} onChange={(e) => setAssignForm({ ...assignForm, assigned_to_user_id: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Condition at Issue" value={assignForm.condition_at_issue} onChange={(e) => setAssignForm({ ...assignForm, condition_at_issue: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded-lg text-sm font-medium">Assign Asset</button>
          </form>

          <form onSubmit={submitTransferAsset} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Transfer Asset Location</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={transferForm.asset_id} onChange={(e) => setTransferForm({ ...transferForm, asset_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Asset</option>
                {assets.map((a) => <option key={a.id} value={a.id}>{a.asset_code} - {a.asset_name}</option>)}
              </select>
              <select required value={transferForm.to_location_id} onChange={(e) => setTransferForm({ ...transferForm, to_location_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Destination Location</option>
                {refs.locations?.map((l) => <option key={l.id} value={l.id}>{l.location_name}</option>)}
              </select>
              <input required placeholder="Transfer Reason" value={transferForm.reason} onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium">Transfer Asset</button>
          </form>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><CheckSquare className="w-4 h-4 text-indigo-600" /> Consumable & Stock Ledger Balances</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr><th className="py-2 px-2">SKU</th><th className="py-2 px-2">Item</th><th className="py-2 px-2">Balance / Min</th><th className="py-2 px-2">Unit Cost</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stockItems.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 px-2 font-mono text-xs">{s.sku}</td>
                    <td className="py-2 px-2 font-medium">{s.item_name}</td>
                    <td className="py-2 px-2">{s.current_quantity} {s.unit_of_measure} (Min {s.minimum_stock})</td>
                    <td className="py-2 px-2">₹{s.unit_cost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><FileText className="w-4 h-4 text-emerald-600" /> QR & Barcode Printable Label Registry</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {assets.slice(0, 12).map((a) => (
                <div key={a.id} className="p-2.5 border border-dashed border-slate-300 rounded-lg bg-slate-50">
                  <div className="font-bold text-slate-900">{a.asset_code}</div>
                  <div>{a.asset_name}</div>
                  <div className="font-mono text-indigo-700 mt-1">QR: {a.qr_identifier}</div>
                  <div className="font-mono text-slate-600">BAR: {a.barcode_value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
