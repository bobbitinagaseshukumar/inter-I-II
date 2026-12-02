import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  XCircle,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../chairman/ChairmanShared';

export const ControlCenterApprovalsAlertsPage = ({ mode = 'approvals' }) => {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [commentById, setCommentById] = useState({});
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'approvals') {
        const res = await apiClient.get('/control-center/approvals', { params: { category: filter } });
        setItems(Array.isArray(res?.data) ? res.data : []);
      } else {
        const res = await apiClient.get('/control-center/alerts', { params: { category: filter, status: 'open' } });
        setItems(Array.isArray(res?.data) ? res.data : []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load governance queue' });
    } finally {
      setLoading(false);
    }
  }, [mode, filter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const decideApproval = async (item, action) => {
    try {
      await apiClient.post(`/control-center/approvals/${encodeURIComponent(item.category)}/${encodeURIComponent(item.id)}`, {
        action,
        comment: commentById[item.id] || '',
      });
      setNotice({ type: 'success', message: `${item.module_label} decision (${action}) recorded and audited.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Approval failed' });
    }
  };

  const transitionAlert = async (alert, status) => {
    try {
      await apiClient.patch(`/control-center/alerts/${alert.id}`, {
        status,
        note: commentById[alert.id] || '',
      });
      setNotice({ type: 'success', message: `Alert moved to "${status}".` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Alert update failed' });
    }
  };

  const categories =
    mode === 'approvals'
      ? ['all', 'admission', 'expense', 'faculty_leave', 'student_leave', 'website_page', 'timetable_change']
      : ['all', 'academic', 'financial', 'administration', 'infrastructure'];

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={mode === 'approvals' ? 'Centralized Multi-Module Approval Center' : 'Institutional Alerts & Exception Monitoring'}
        subtitle={
          mode === 'approvals'
            ? 'Decisions enforce canonical module RBAC, segregation of duties, double-approval prevention, and immutable audit logs.'
            : 'Real rule-driven alerts calculated directly from live ERP inventory, library, finance, and HR tables.'
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      <div className="flex flex-wrap gap-1.5 bg-white p-3 rounded-xl border border-slate-200">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border ${
              filter === cat ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            {cat.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-44 bg-slate-100 rounded-2xl animate-pulse" />
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <div className="text-sm font-bold text-slate-900">
            {mode === 'approvals' ? 'All Authorized Approvals Cleared' : 'No Open Alerts Matching Selected Filter'}
          </div>
          <p className="text-xs text-slate-500">Queue updates in real time as records across college modules change.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                    {mode === 'approvals' ? item.module_label : `${item.category} • ${item.severity}`}
                  </span>
                  <span className="font-mono text-xs text-slate-500">{item.reference_code || item.source_module}</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {item.current_status || item.status}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                {item.description && <p className="text-xs text-slate-600">{item.description}</p>}
                {item.recommended_action && (
                  <p className="text-xs text-blue-700 font-medium">Recommended: {item.recommended_action}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  placeholder="Optional remark..."
                  value={commentById[item.id] || ''}
                  onChange={(e) => setCommentById((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 w-44"
                />
                {mode === 'approvals' ? (
                  <>
                    <button type="button" onClick={() => decideApproval(item, 'approve')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                      Approve
                    </button>
                    <button type="button" onClick={() => decideApproval(item, 'reject')} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold">
                      Reject
                    </button>
                  </>
                ) : (
                  <>
                    {item.status === 'new' && (
                      <button type="button" onClick={() => transitionAlert(item, 'acknowledged')} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-semibold">
                        Acknowledge
                      </button>
                    )}
                    <button type="button" onClick={() => transitionAlert(item, 'resolved')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                      Resolve
                    </button>
                  </>
                )}
                {item.drilldown_path && (
                  <Link to={item.drilldown_path} className="p-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50" title="Open module">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ControlCenterApprovalsAlertsPage;
