import React, { useState, useEffect } from 'react';
import {
  DollarSign, GitBranch, ShieldCheck, CheckCircle2, AlertCircle,
  Plus, History, ArrowRight, Eye, RefreshCw, Send, Check, X, ShieldAlert
} from 'lucide-react';
import apiClient from '../../../api/client';

export const FeeGovernanceTab = ({ showNotification }) => {
  const [structures, setStructures] = useState([]);
  const [feeHeads, setFeeHeads] = useState([]);
  const [loading, setLoading] = useState(false);

  // Version history modal
  const [selectedStructure, setSelectedStructure] = useState(null);
  const [versionHistory, setVersionHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Create new version modal
  const [newVersionModalOpen, setNewVersionModalOpen] = useState(false);
  const [versionForm, setVersionForm] = useState({
    title: '',
    changeSummary: '',
    effectiveFrom: new Date().toISOString().split('T')[0],
    items: [],
  });
  const [savingVersion, setSavingVersion] = useState(false);

  const fetchFeeStructures = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/admin-control/fees/structures');
      if (res.success && res.data) {
        setStructures(res.data.feeStructures || []);
        setFeeHeads(res.data.feeHeads || []);
      }
    } catch (err) {
      showNotification(err.message || 'Failed to fetch fee structures', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeeStructures();
  }, []);

  const openVersionHistory = async (structure) => {
    setSelectedStructure(structure);
    setHistoryLoading(true);
    try {
      const res = await apiClient.get(`/admin-control/fees/structures/${structure.id}/versions`);
      if (res.success && res.data) {
        setVersionHistory(res.data.versions || []);
      }
    } catch (err) {
      showNotification(err.message || 'Failed to fetch version history', 'error');
    } finally {
      setHistoryLoading(false);
    }
  };

  const openNewVersionModal = (structure) => {
    setSelectedStructure(structure);
    // Initialize items with structure's current items or all active fee heads
    const initialItems = feeHeads.map(fh => {
      const existing = structure.items?.find(it => it.fee_head_id === fh.id);
      return {
        fee_head_id: fh.id,
        head_name: fh.name,
        amount: existing ? parseFloat(existing.amount) : parseFloat(fh.default_amount),
        is_optional: existing ? existing.is_optional : !fh.is_mandatory,
      };
    });

    setVersionForm({
      title: `Fee Revision for ${structure.name} (AY 2026–27)`,
      changeSummary: 'Routine academic year adjustment approved by management',
      effectiveFrom: new Date().toISOString().split('T')[0],
      items: initialItems,
    });
    setNewVersionModalOpen(true);
  };

  const handleItemAmountChange = (headId, val) => {
    setVersionForm(prev => ({
      ...prev,
      items: prev.items.map(it => it.fee_head_id === headId ? { ...it, amount: parseFloat(val) || 0 } : it),
    }));
  };

  const handleCreateVersionSubmit = async (e) => {
    e.preventDefault();
    setSavingVersion(true);
    try {
      const res = await apiClient.post(`/admin-control/fees/structures/${selectedStructure.id}/versions`, {
        title: versionForm.title,
        changeSummary: versionForm.changeSummary,
        effectiveFrom: versionForm.effectiveFrom,
        items: versionForm.items,
      });
      showNotification(res.message || 'New fee version created and submitted for approval');
      setNewVersionModalOpen(false);
      fetchFeeStructures();
      if (selectedStructure) openVersionHistory(selectedStructure);
    } catch (err) {
      showNotification(err.message || 'Failed to create fee version', 'error');
    } finally {
      setSavingVersion(false);
    }
  };

  const handleApproveVersion = async (versionId) => {
    try {
      const res = await apiClient.post(`/admin-control/fees/versions/${versionId}/approve`, {
        comments: 'Officially reviewed and endorsed by Principal/Chairman',
      });
      showNotification(res.message || 'Fee version approved');
      if (selectedStructure) openVersionHistory(selectedStructure);
      fetchFeeStructures();
    } catch (err) {
      showNotification(err.message || 'Approval failed', 'error');
    }
  };

  const handlePublishVersion = async (versionId) => {
    if (!window.confirm('Publish this fee structure version to the live college portal? Prospective intakes will receive this fee structure. Existing payment receipts remain immutable.')) {
      return;
    }
    try {
      const res = await apiClient.post(`/admin-control/fees/versions/${versionId}/publish`, {});
      showNotification(res.message || 'Fee version published to active operations');
      if (selectedStructure) openVersionHistory(selectedStructure);
      fetchFeeStructures();
    } catch (err) {
      showNotification(err.message || 'Publishing failed', 'error');
    }
  };

  const computedNewTotal = versionForm.items.reduce((sum, it) => sum + (parseFloat(it.amount) || 0), 0);
  const currentTotal = selectedStructure ? parseFloat(selectedStructure.total_amount) : 0;
  const netDiff = computedNewTotal - currentTotal;

  return (
    <div className="space-y-6">
      {/* Financial Safety Banner */}
      <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-900 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="text-xs">
          <p className="font-bold">Financial Immutability & Version Governance Policy</p>
          <p className="text-blue-800 mt-0.5">
            Any modification to college fee structures generates an immutable, versioned snapshot. Publishing a version immediately governs all new student enrollments, while historical transactions, completed receipts, and payment logs remain permanently unaltered.
          </p>
        </div>
      </div>

      {/* Fee Structures Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-3 py-12 text-center text-slate-400 bg-white rounded-xl border border-slate-200">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
            Loading fee structures...
          </div>
        ) : (
          structures.map((fs) => (
            <div key={fs.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-2xs font-bold text-slate-500 uppercase px-2 py-0.5 bg-slate-100 rounded">
                    {fs.code || `FS-${fs.id}`}
                  </span>
                  <span className="inline-flex items-center gap-1 text-2xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3" /> Active
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900">{fs.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {fs.branch_name} ({fs.branch_code}) • {fs.year_name || 'Intermediate 1st Year'}
                </p>

                <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Current Total Fee:</span>
                    <span className="text-base font-bold text-slate-900">
                      ₹{parseFloat(fs.total_amount).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-2xs text-slate-400 mt-1">
                    <span>Versions Created:</span>
                    <span className="font-semibold text-slate-700">{fs.version_count || 1} iterations</span>
                  </div>
                </div>

                {/* Breakdown summary */}
                <div className="mt-3 space-y-1 text-2xs text-slate-600">
                  {fs.items?.slice(0, 3).map((it) => (
                    <div key={it.id} className="flex justify-between">
                      <span className="text-slate-500">{it.head_name}:</span>
                      <span className="font-semibold">₹{parseFloat(it.amount).toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                  {fs.items?.length > 3 && (
                    <p className="text-3xs text-slate-400 italic">+{fs.items.length - 3} more fee heads</p>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => openVersionHistory(fs)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors flex items-center gap-1"
                >
                  <History className="w-3.5 h-3.5" /> Versions
                </button>
                <button
                  onClick={() => openNewVersionModal(fs)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors flex items-center gap-1 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" /> Propose Revision
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* VERSION HISTORY MODAL */}
      {selectedStructure && !newVersionModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-xs z-10">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Version History & Audit Tree: {selectedStructure.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Branch: {selectedStructure.branch_name} • Current Published: ₹{parseFloat(selectedStructure.total_amount).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                onClick={() => setSelectedStructure(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {historyLoading ? (
                <div className="py-8 text-center text-slate-400">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                  Loading version iterations...
                </div>
              ) : versionHistory.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 text-center text-xs text-slate-500">
                  No previous version branches recorded yet. Base structure v1 active.
                </div>
              ) : (
                <div className="space-y-3">
                  {versionHistory.map((ver) => (
                    <div
                      key={ver.id}
                      className={`p-4 rounded-xl border transition-all ${
                        ver.status === 'published'
                          ? 'border-emerald-300 bg-emerald-50/40 shadow-xs'
                          : ver.status === 'approved'
                          ? 'border-blue-200 bg-blue-50/30'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              v{ver.version_number}: {ver.title}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-2xs font-semibold uppercase tracking-wider ${
                                ver.status === 'published'
                                  ? 'bg-emerald-600 text-white'
                                  : ver.status === 'approved'
                                  ? 'bg-blue-600 text-white'
                                  : ver.status === 'superseded'
                                  ? 'bg-slate-200 text-slate-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {ver.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1 italic">
                            "{ver.change_summary || 'No summary notes'}"
                          </p>
                          <p className="text-2xs text-slate-400 mt-1">
                            Effective: {ver.effective_from} • Created: {new Date(ver.created_at).toLocaleDateString('en-IN')}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-lg font-bold text-slate-900">
                            ₹{parseFloat(ver.total_amount).toLocaleString('en-IN')}
                          </p>

                          <div className="flex items-center gap-2 mt-2 justify-end">
                            {ver.status === 'pending_approval' && (
                              <button
                                onClick={() => handleApproveVersion(ver.id)}
                                className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-2xs transition-colors"
                              >
                                Approve Version
                              </button>
                            )}
                            {ver.status === 'approved' && (
                              <button
                                onClick={() => handlePublishVersion(ver.id)}
                                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-2xs transition-colors shadow-2xs"
                              >
                                Publish to Portal
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CREATE NEW VERSION MODAL */}
      {newVersionModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-xs z-10">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Propose Fee Structure Revision
                </h2>
                <p className="text-xs text-slate-500">
                  Target: {selectedStructure?.name} ({selectedStructure?.branch_name})
                </p>
              </div>
              <button
                onClick={() => setNewVersionModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateVersionSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Version Title</label>
                <input
                  type="text"
                  required
                  value={versionForm.title}
                  onChange={(e) => setVersionForm({ ...versionForm, title: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Effective Date</label>
                  <input
                    type="date"
                    required
                    value={versionForm.effectiveFrom}
                    onChange={(e) => setVersionForm({ ...versionForm, effectiveFrom: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Audit Justification</label>
                  <input
                    type="text"
                    required
                    value={versionForm.changeSummary}
                    onChange={(e) => setVersionForm({ ...versionForm, changeSummary: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              {/* Fee Heads Adjustment Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden mt-3">
                <div className="p-3 bg-slate-50 border-b border-slate-200 font-bold text-2xs uppercase tracking-wider text-slate-500 flex justify-between">
                  <span>Fee Head & Description</span>
                  <span>Amount (₹)</span>
                </div>
                <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                  {versionForm.items.map((item) => (
                    <div key={item.fee_head_id} className="p-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-slate-900">{item.head_name}</p>
                        <p className="text-2xs text-slate-400">Head ID: #{item.fee_head_id}</p>
                      </div>
                      <div className="w-36">
                        <input
                          type="number"
                          min="0"
                          step="100"
                          required
                          value={item.amount}
                          onChange={(e) => handleItemAmountChange(item.fee_head_id, e.target.value)}
                          className="w-full p-2 rounded border border-slate-200 text-right font-mono font-semibold"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Total & Diff Summary Card */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <p className="text-2xs font-bold text-slate-400 uppercase">Previous Total</p>
                  <p className="text-sm font-semibold text-slate-700">₹{currentTotal.toLocaleString('en-IN')}</p>
                </div>
                <div className="text-center">
                  <p className="text-2xs font-bold text-slate-400 uppercase">Calculated Diff</p>
                  <p className={`text-sm font-bold ${netDiff > 0 ? 'text-amber-600' : netDiff < 0 ? 'text-emerald-600' : 'text-slate-600'}`}>
                    {netDiff > 0 ? `+₹${netDiff.toLocaleString('en-IN')}` : netDiff < 0 ? `-₹${Math.abs(netDiff).toLocaleString('en-IN')}` : '₹0 (No change)'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xs font-bold text-slate-400 uppercase">Proposed New Total</p>
                  <p className="text-lg font-bold text-blue-600">₹{computedNewTotal.toLocaleString('en-IN')}</p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setNewVersionModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingVersion}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs disabled:opacity-50"
                >
                  {savingVersion ? 'Creating Version...' : 'Submit for Principal Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
