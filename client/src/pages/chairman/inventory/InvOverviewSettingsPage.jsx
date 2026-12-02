import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers, DollarSign, Shield, Bell, Settings, BarChart3, CheckSquare } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function InvOverviewSettingsPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [logs, setLogs] = useState([]);
  const [settingsForm, setSettingsForm] = useState({
    chairman_approval_threshold: 25000,
    principal_approval_threshold: 10000,
    allow_student_asset_borrowing: true,
    block_self_purchase_approval: true,
    warranty_alert_days: 60,
  });

  const loadAll = useCallback(async () => {
    try {
      const [ovRes, rfRes] = await Promise.all([
        apiClient.get('/inventory/v2/overview'),
        apiClient.get('/inventory/v2/reference-options'),
      ]);
      setOverview(ovRes.data?.data || null);
      if (rfRes.data?.data?.settings) {
        setSettingsForm((p) => ({ ...p, ...rfRes.data.data.settings }));
      }
      if (mode === 'activity') {
        const lRes = await apiClient.get('/inventory/v2/activity-logs');
        setLogs(lRes.data?.data || []);
      }
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load inventory executive overview');
    }
  }, [mode, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/inventory/v2/settings', settingsForm);
      toast?.success('Inventory governance & purchase thresholds updated.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save inventory settings');
    }
  };

  const kpis = overview?.kpis || {};
  const deptDist = overview?.department_distribution || [];
  const lowStock = overview?.low_stock_alerts || [];

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'settings' ? 'Inventory Governance & Approval Policy Settings'
                : mode === 'reports' ? 'Institutional Asset Valuation & Stock Reports'
                  : mode === 'notifications' ? 'Low Stock, Warranty Expiry & Audit Alerts'
                    : mode === 'activity' ? 'Inventory Operations & Asset Audit Log'
                      : 'Inventory & Institutional Asset Overview'}
            </h1>
            <p className="text-sm text-slate-600">
              Campus asset valuation, stock balances, QR lifecycle, multi-tier purchase approval & Expense-synced vendor billing.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => navigate('/dashboard/chairman/inventory/asset-register')} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium">
              Asset Register ({kpis.total_assets ?? 0})
            </button>
            <button onClick={() => navigate('/dashboard/chairman/inventory/purchase-requests')} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium">
              Purchase Queue ({kpis.pending_purchase_requests ?? 0})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Fixed Assets</span><Layers className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.total_assets ?? 0}</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.active_assets ?? 0} Active · {kpis.maintenance_assets ?? 0} Maint · {kpis.lost_assets ?? 0} Lost</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Institutional Valuation</span><DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">₹{Number(kpis.current_valuation ?? 0).toLocaleString()}</div>
            <div className="text-xs text-slate-500 mt-1">Assets ₹{Number(kpis.total_asset_value ?? 0).toLocaleString()} · Stock ₹{Number(kpis.total_stock_value ?? 0).toLocaleString()}</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Stock & Alerts</span><Bell className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.total_stock_units ?? 0} Units</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.low_stock_count ?? 0} Low Stock · {kpis.out_of_stock_count ?? 0} Out</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Warranty & Disposal</span><Shield className="w-4 h-4 text-rose-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.warranty_alerts_count ?? 0} Expiring</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.damaged_assets ?? 0} Damaged · {kpis.disposal_count ?? 0} Disposals</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-indigo-600" /> Department Asset Allocation Summary</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr><th className="py-2 px-3">Department</th><th className="py-2 px-3">Assets</th><th className="py-2 px-3">Purchase Valuation</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deptDist.map((d, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3 font-medium">{d.department_name}</td>
                    <td className="py-2 px-3">{d.assets_count}</td>
                    <td className="py-2 px-3">₹{Number(d.dept_value || 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><CheckSquare className="w-4 h-4 text-amber-600" /> Reorder & Low Stock Alert Items</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr><th className="py-2 px-3">SKU</th><th className="py-2 px-3">Item</th><th className="py-2 px-3">Current / Min</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lowStock.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 px-3 font-mono text-xs">{s.sku}</td>
                    <td className="py-2 px-3">{s.item_name}</td>
                    <td className="py-2 px-3 text-rose-600 font-semibold">{s.current_quantity} / {s.minimum_stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {mode === 'activity' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3">Inventory Activity Audit Trail</h2>
            <ul className="divide-y divide-slate-100 text-xs">
              {logs.map((l) => (
                <li key={l.id} className="py-2 flex flex-wrap justify-between gap-2">
                  <span><strong>{l.action}</strong> ({l.entity_type}) · {l.actor_email || 'System'}</span>
                  <span className="text-slate-500">{String(l.created_at).slice(0, 19).replace('T', ' ')}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSaveSettings} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2"><Settings className="w-5 h-5 text-indigo-600" /> Purchase Thresholds & Asset Control Rules</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Chairman Approval Threshold (₹)</label>
              <input type="number" min="0" value={settingsForm.chairman_approval_threshold} onChange={(e) => setSettingsForm({ ...settingsForm, chairman_approval_threshold: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Principal Approval Threshold (₹)</label>
              <input type="number" min="0" value={settingsForm.principal_approval_threshold} onChange={(e) => setSettingsForm({ ...settingsForm, principal_approval_threshold: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Warranty Expiry Alert Window (Days)</label>
              <input type="number" min="1" max="365" value={settingsForm.warranty_alert_days} onChange={(e) => setSettingsForm({ ...settingsForm, warranty_alert_days: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(settingsForm.block_self_purchase_approval)} onChange={(e) => setSettingsForm({ ...settingsForm, block_self_purchase_approval: e.target.checked })} />
              Block Self-Purchase Approval (Enforce Separation of Duties)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(settingsForm.allow_student_asset_borrowing)} onChange={(e) => setSettingsForm({ ...settingsForm, allow_student_asset_borrowing: e.target.checked })} />
              Allow Student Temporary Equipment Issue
            </label>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Save Inventory Policy</button>
        </form>
      </div>
    </PageTransition>
  );
}
