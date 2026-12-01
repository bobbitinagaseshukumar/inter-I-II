import React, { useState, useEffect, useCallback } from 'react';
import { Briefcase, UserPlus, Shield, Activity, KeyRound, CheckCircle2 } from 'lucide-react';
import apiClient from '../../api/client';
import { ChairmanHeader, ToastBanner, StatTile } from './ChairmanShared';
import { formatINR, formatDate } from '../../components/fees/feeUtils';

export const ChairmanAccountantCentre = ({ mode = 'list' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accountants, setAccountants] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [activity, setActivity] = useState([]);

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    employee_code: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/chairman-control/accountants');
      if (res?.success && res.data) {
        setAccountants(res.data.accountants || []);
        setPermissions(res.data.permissions || []);
        setActivity(res.data.activity || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddAccountant = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/chairman-control/accountants', form);
      setNotice({ type: 'success', message: `Accountant "${form.full_name}" added with treasury portal access.` });
      setForm({ full_name: '', email: '', password: '', phone: '', employee_code: '' });
      setShowAdd(false);
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to create accountant profile.' });
    }
  };

  const handleAccountToggle = async (userId, action) => {
    try {
      await apiClient.post(`/admin/accounts/${userId}/${action}`);
      setNotice({ type: 'success', message: `Accountant portal updated (${action}).` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Action failed.' });
    }
  };

  const handlePermissionToggle = async (permRow) => {
    try {
      await apiClient.put('/chairman-control/permissions', {
        role_name: 'accountant',
        module_key: permRow.module_key,
        module_label: permRow.module_label,
        can_view: permRow.can_view,
        can_create: permRow.can_create,
        can_edit: !permRow.can_edit,
        can_delete: permRow.can_delete,
        can_approve: !permRow.can_approve,
        can_publish: permRow.can_publish,
        can_export: permRow.can_export,
      });
      setNotice({ type: 'success', message: `Updated permission matrix for ${permRow.module_label}.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to update permission.' });
    }
  };

  if (mode === 'permissions') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Accountant Management • Part 13"
          title="Accountant Role Permissions & Verification Authority"
          subtitle="Control what accountants can verify, issue receipts for, collect in cash, modify, or export."
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Treasury Module</th><th className="px-4 py-3">View</th><th className="px-4 py-3">Create / Collect</th><th className="px-4 py-3">Verify / Approve</th><th className="px-4 py-3">Export</th><th className="px-4 py-3 text-right">Toggle Authority</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {permissions.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Default accountant fee collection & proof verification rules active.</td></tr>
              ) : permissions.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{p.module_label || p.module_key}</td>
                  <td className="px-4 py-3">{p.can_view ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3">{p.can_create ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-700">{p.can_approve ? 'Allowed' : 'Restricted'}</td>
                  <td className="px-4 py-3">{p.can_export ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => handlePermissionToggle(p)} className="px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700">
                      Toggle Approve/Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'activity') {
    const totalVerifiedCash = activity.filter((a) => a.payment_method === 'cash').reduce((sum, a) => sum + Number(a.amount || 0), 0);
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Accountant Management • Part 13"
          title="Accountant Activity, Daily Cash & Proof Approvals"
          subtitle="Track every verified receipt, cash collection entry, and UTR approval timestamp across treasury staff."
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatTile label="Recorded Collections" value={activity.length} sub="Recent treasury logs" icon={Activity} tone="blue" />
          <StatTile label="Cash Handled" value={formatINR(totalVerifiedCash)} sub="In displayed ledger window" icon={Briefcase} tone="emerald" />
          <StatTile label="Active Accountants" value={accountants.length} sub="Verified treasury officers" icon={CheckCircle2} tone="indigo" />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Receipt / Ref</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Timestamp</th><th className="px-4 py-3 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activity.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No accountant collection entries yet.</td></tr>
              ) : activity.map((tx) => (
                <tr key={tx.id}>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{tx.receipt_number || tx.transaction_reference || `#${tx.id}`}</td>
                  <td className="px-4 py-3 uppercase text-slate-600">{tx.payment_method}</td>
                  <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase">{tx.status}</span></td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(tx.payment_date || tx.created_at)}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900">{formatINR(tx.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Accountant Management • Part 13"
        title="Accountant Directory & Onboarding"
        subtitle="Manage college finance officers, provision new accountant logins, and supervise active treasury accounts."
        actions={
          <button type="button" onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
            <UserPlus className="w-4 h-4" /> Add Accountant
          </button>
        }
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {showAdd && (
        <form onSubmit={handleAddAccountant} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs items-end">
          <div><label className="font-semibold text-slate-700 block mb-1">Full Name *</label><input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          <div><label className="font-semibold text-slate-700 block mb-1">Email (Login ID) *</label><input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          <div><label className="font-semibold text-slate-700 block mb-1">Password *</label><input required minLength={6} placeholder="Account@123" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          <div><label className="font-semibold text-slate-700 block mb-1">Employee Code</label><input placeholder="ACC-2026-02" value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          <div className="flex gap-2">
            <button type="submit" className="flex-1 px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Create</button>
            <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-2 rounded-lg border border-slate-200 text-slate-600">Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
            <tr><th className="px-4 py-3">Accountant</th><th className="px-4 py-3">Employee Code</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Controls</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">Loading accountants...</td></tr>
            ) : accountants.map((acc) => (
              <tr key={acc.id}>
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900">{acc.full_name}</div>
                  <div className="text-[11px] text-slate-500">{acc.email} {acc.phone ? `• ${acc.phone}` : ''}</div>
                </td>
                <td className="px-4 py-3 font-mono text-slate-700">{acc.employee_code || `ACC-${acc.id}`}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${acc.is_suspended ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                    {acc.is_suspended ? 'suspended' : 'active'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-1.5">
                  {acc.user_id && (
                    <>
                      <button type="button" onClick={() => handleAccountToggle(acc.user_id, 'send-password-reset')} className="px-2.5 py-1 rounded border border-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1">
                        <KeyRound className="w-3 h-3" /> Reset PW
                      </button>
                      <button type="button" onClick={() => handleAccountToggle(acc.user_id, acc.is_suspended ? 'reactivate' : 'suspend')} className="px-2.5 py-1 rounded border border-amber-200 text-amber-700 font-semibold">
                        <Shield className="w-3 h-3 inline mr-1" />{acc.is_suspended ? 'Activate' : 'Suspend'}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ChairmanAccountantCentre;
