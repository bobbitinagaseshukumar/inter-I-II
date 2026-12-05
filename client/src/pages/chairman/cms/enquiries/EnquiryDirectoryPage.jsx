import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Eye, RefreshCw, Search, UserPlus } from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';

const QUEUE_TITLES = {
  all: 'All Website Enquiries',
  contact: 'Contact Form Messages',
  admission: 'Admission Lead Enquiries',
  academic: 'Academic Program Enquiries',
  parent: 'Parent Enquiries',
  visit: 'Campus Visit Requests',
  callback: 'Callback Requests',
  general: 'General Questions',
  pending: 'Pending Enquiries Queue',
  new: 'New Unreviewed Enquiries',
  assigned: 'Assigned Enquiries',
  in_progress: 'In Progress Enquiries',
  waiting_for_response: 'Waiting for Response',
  resolved: 'Resolved Enquiries',
  closed: 'Closed Enquiries',
  spam: 'Spam & Rejected Enquiries',
  assignment: 'Bulk Enquiry Assignment Queue',
  followups: 'Overdue & Scheduled Follow-ups',
};

export const EnquiryDirectoryPage = ({ queue = 'all' }) => {
  const [items, setItems] = useState([]);
  const [staff, setStaff] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkUserId, setBulkUserId] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, staffRes] = await Promise.all([
        apiClient.get('/enquiries', {
          params: {
            queue: queue === 'assignment' || queue === 'followups' ? 'pending' : queue,
            overdue: queue === 'followups' ? true : undefined,
            search: search || undefined,
            limit: 50,
          },
        }),
        apiClient.get('/enquiries/staff'),
      ]);
      setItems(listRes?.data?.items || []);
      setStaff(staffRes?.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load enquiries' });
    } finally {
      setLoading(false);
    }
  }, [queue, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBulkAssign = async (e) => {
    e.preventDefault();
    if (!bulkUserId || selectedIds.length === 0) return;
    try {
      const res = await apiClient.post('/enquiries/bulk-assign', {
        enquiry_ids: selectedIds,
        assigned_user_id: bulkUserId,
        reason: 'Assigned from queue manager',
      });
      setNotice({ type: 'success', message: `Assigned ${res?.data?.assignedCount || selectedIds.length} enquiries cleanly.` });
      setSelectedIds([]);
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Bulk assignment failed' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Management • Enquiry Queues"
        title={QUEUE_TITLES[queue] || 'Website Enquiries'}
        subtitle="Inspect submissions, route enquiries to authorized admission or academic coordinators, and manage follow-up SLAs."
        actions={
          <button type="button" onClick={loadData} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh Queue
          </button>
        }
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ref number, name, email, phone, or subject..."
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300"
          />
        </div>

        {(selectedIds.length > 0 || queue === 'assignment') && (
          <form onSubmit={handleBulkAssign} className="flex flex-wrap items-center gap-2">
            <select value={bulkUserId} onChange={(e) => setBulkUserId(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="">Assign Selected ({selectedIds.length}) To...</option>
              {staff.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name || st.email} ({st.role_name})
                </option>
              ))}
            </select>
            <button type="submit" disabled={!bulkUserId || selectedIds.length === 0} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 text-white font-semibold disabled:opacity-50">
              <UserPlus className="w-3.5 h-3.5" /> Assign
            </button>
          </form>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading enquiries...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No enquiries match this filter queue.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((e) => {
              const checked = selectedIds.includes(e.id);
              return (
                <div key={e.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(ev) =>
                        setSelectedIds((prev) => (ev.target.checked ? [...prev, e.id] : prev.filter((x) => x !== e.id)))
                      }
                      className="mt-1"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">{e.reference_number}</code>
                        <span className="text-xs font-bold text-slate-900">{e.subject}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700">{e.enquiry_type}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          e.status === 'resolved' || e.status === 'closed' ? 'bg-emerald-100 text-emerald-700' : e.status === 'new' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {e.status.replace(/_/g, ' ')}
                        </span>
                        {e.overdue_followups_count > 0 && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-rose-100 text-rose-700">
                            {e.overdue_followups_count} Overdue Follow-up
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{e.message}</p>
                      <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                        <span>Visitor: <strong>{e.full_name}</strong> ({e.phone})</span>
                        {e.assigned_name && <span>Assigned: <strong>{e.assigned_name}</strong></span>}
                        {e.preferred_visit_date && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <Calendar className="w-3 h-3" /> Visit: {new Date(e.preferred_visit_date).toLocaleDateString('en-IN')} ({e.preferred_time_range || 'TBD'})
                          </span>
                        )}
                        <span>{new Date(e.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                  <Link
                    to={`/admin/website/enquiries/${e.id}`}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Eye className="w-3.5 h-3.5" /> Open Workspace
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default EnquiryDirectoryPage;
