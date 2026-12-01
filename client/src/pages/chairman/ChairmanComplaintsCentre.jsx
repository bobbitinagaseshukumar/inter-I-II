import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { MessageSquare, CheckCircle2, RotateCcw } from 'lucide-react';
import apiClient from '../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from './ChairmanShared';
import { formatDate } from '../../components/fees/feeUtils';

export const ChairmanComplaintsCentre = ({ mode = 'all' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [complaints, setComplaints] = useState([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [drafts, setDrafts] = useState({});

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/chairman-control/complaints');
      if (res?.success && Array.isArray(res.data)) setComplaints(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const handleUpdateComplaint = async (item, status) => {
    const draft = drafts[item.id] || {};
    try {
      await apiClient.patch(`/chairman-control/complaints/${item.id}`, {
        status,
        assigned_to_name: draft.assigned_to_name ?? item.assigned_to_name ?? 'Principal Office',
        internal_remarks: draft.internal_remarks ?? item.internal_remarks ?? '',
        public_reply: draft.public_reply ?? item.public_reply ?? 'Reviewed by Chairman Governance Cell.',
      });
      setNotice({ type: 'success', message: `Complaint ${item.ticket_number || `#${item.id}`} updated to ${status}.` });
      await loadComplaints();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to update complaint.' });
    }
  };

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      if (mode === 'unresolved' && (c.status === 'resolved' || c.status === 'closed' || c.status === 'rejected')) return false;
      if (roleFilter !== 'all' && c.submitted_by_role !== roleFilter) return false;
      return true;
    });
  }, [complaints, mode, roleFilter]);

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Complaints & Grievances • Part 15"
        title={mode === 'unresolved' ? 'Unresolved Escalated Complaints' : 'Campus Complaints & Grievances Inbox'}
        subtitle="Review grievances from Students, Parents, Faculty, and Staff; assign owners, add internal audit notes, post public replies, and resolve or reopen cases."
        actions={
          <div className="flex items-center gap-2">
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700">
              <option value="all">All Roles</option>
              <option value="student">Students</option>
              <option value="parent">Parents</option>
              <option value="faculty">Faculty</option>
              <option value="accountant">Staff / Accountant</option>
            </select>
            <ExportCsvButton
              filename="complaints-grievances.csv"
              columns={[
                { key: 'ticket_number', label: 'Ticket' },
                { key: 'submitted_by_name', label: 'Submitted By' },
                { key: 'submitted_by_role', label: 'Role' },
                { key: 'category', label: 'Category' },
                { key: 'subject', label: 'Subject' },
                { key: 'status', label: 'Status' },
              ]}
              rows={filtered}
            />
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <div className="space-y-4">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">Loading grievance inbox...</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">No complaints matching current filters.</div>
        ) : filtered.map((c) => {
          const d = drafts[c.id] || {};
          const setDraft = (patch) => setDrafts((prev) => ({ ...prev, [c.id]: { ...(prev[c.id] || {}), ...patch } }));
          return (
            <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-blue-600" />
                  <span className="font-mono font-bold text-slate-900">{c.ticket_number || `GRV-${c.id}`}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold uppercase text-[10px]">{c.submitted_by_role || 'student'}</span>
                  <span className="text-slate-500">• {c.submitted_by_name}</span>
                  <span className="text-slate-400">• {formatDate(c.created_at)}</span>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  c.status === 'resolved' || c.status === 'closed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                  c.status === 'in_review' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  {c.status || 'open'}
                </span>
              </div>

              <div>
                <div className="font-bold text-sm text-slate-900">{c.subject}</div>
                <p className="text-slate-600 mt-1">{c.description}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <input
                  placeholder="Assign to (e.g. Principal / Transport Head)"
                  value={d.assigned_to_name ?? c.assigned_to_name ?? ''}
                  onChange={(e) => setDraft({ assigned_to_name: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Internal chairman/staff remarks"
                  value={d.internal_remarks ?? c.internal_remarks ?? ''}
                  onChange={(e) => setDraft({ internal_remarks: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Official public response to complainant"
                  value={d.public_reply ?? c.public_reply ?? ''}
                  onChange={(e) => setDraft({ public_reply: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button type="button" onClick={() => handleUpdateComplaint(c, 'in_review')} className="px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 hover:bg-blue-50 font-semibold">
                  Mark In Review
                </button>
                {c.status !== 'resolved' ? (
                  <button type="button" onClick={() => handleUpdateComplaint(c, 'resolved')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Resolve Case
                  </button>
                ) : (
                  <button type="button" onClick={() => handleUpdateComplaint(c, 'open')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-200 text-amber-700 hover:bg-amber-50 font-semibold">
                    <RotateCcw className="w-3.5 h-3.5" /> Reopen
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ChairmanComplaintsCentre;
