import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  EyeOff,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';

const MODE_PRESETS = {
  all: { title: 'All Homepage Updates', subtitle: 'Manage every homepage notice, circular, exam announcement, event, and news item.' },
  circulars: { title: 'Circulars on Homepage', subtitle: 'Approved public circulars eligible for homepage ticker and notices display.', category: 'Circular' },
  exams: { title: 'Examination and Marks Updates', subtitle: 'Exam schedules and result release dispatches linked safely without exposing private marks.', sourceModule: 'examinations' },
  academic: { title: 'Academic Announcements', subtitle: 'Academic instructions, syllabus circulars, and class notices.', category: 'Academic' },
  admissions: { title: 'Admission Announcements', subtitle: 'Admission opening alerts, eligibility notices, and application deadlines.', category: 'Admission' },
  news: { title: 'College News', subtitle: 'Institutional press news and campus dispatches.', category: 'General News' },
  emergency: { title: 'Emergency Notices', subtitle: 'Auditable high-priority emergency dispatches requiring Chairman authorization.', priority: 'Emergency' },
  featured: { title: 'Featured Updates', subtitle: 'Updates marked as Featured for prominent spotlight cards and priority sorting.', featuredOnly: true },
  scheduled: { title: 'Scheduled Updates', subtitle: 'Updates queued for future automatic publication on their scheduled_at timestamp.', status: 'scheduled' },
  published: { title: 'Published Updates', subtitle: 'Updates currently live on the public homepage ticker and announcement portals.', status: 'published' },
  expired: { title: 'Expired Updates', subtitle: 'Updates whose expires_at timestamp has passed cleanly.', status: 'expired' },
  drafts: { title: 'Draft Updates', subtitle: 'Unpublished drafts and pending source-module dispatches awaiting Chairman review.', status: 'draft' },
};

export const UpdatesDirectoryPage = ({ mode = 'all' }) => {
  const navigate = useNavigate();
  const preset = MODE_PRESETS[mode] || MODE_PRESETS.all;

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(preset.status || 'all');
  const [categoryFilter, setCategoryFilter] = useState(preset.category || 'all');
  const [priorityFilter, setPriorityFilter] = useState(preset.priority || 'all');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    setStatusFilter(preset.status || 'all');
    setCategoryFilter(preset.category || 'all');
    setPriorityFilter(preset.priority || 'all');
  }, [mode, preset.status, preset.category, preset.priority]);

  const loadList = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const res = await apiClient.get('/homepage-updates', {
          params: {
            status: statusFilter,
            category: categoryFilter,
            priority: priorityFilter,
            sourceModule: preset.sourceModule || undefined,
            featuredOnly: preset.featuredOnly ? 'true' : undefined,
            search: search || undefined,
            page,
            limit: 30,
          },
        });
        setItems(res?.data?.items || []);
        setPagination(res?.data?.pagination || { total: 0, page: 1, totalPages: 1 });
      } catch (err) {
        setNotice({ type: 'error', message: err?.message || 'Failed to load updates.' });
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, categoryFilter, priorityFilter, preset.sourceModule, preset.featuredOnly, search]
  );

  useEffect(() => {
    loadList(1);
  }, [loadList]);

  const handleAction = async (fn, successMsg) => {
    try {
      await fn();
      setNotice({ type: 'success', message: successMsg });
      loadList(pagination.page);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Operation failed.' });
    }
  };

  const moveItem = async (idx, dir) => {
    const next = [...items];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setItems(next);
    try {
      await apiClient.patch('/homepage-updates/reorder', { orderedIds: next.map((i) => i.id) });
      setNotice({ type: 'success', message: 'Display order updated live.' });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Reorder failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={preset.title}
        subtitle={preset.subtitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleAction(() => apiClient.post('/homepage-updates/sync-sources'), 'Synchronized eligible updates from source college modules.')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sync Sources
            </button>
            <Link
              to="/admin/website/updates/create"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" /> Create Update
            </Link>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <div className="relative sm:col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search headline or summary..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="all">All Lifecycle Statuses</option>
          <option value="published">Published Live</option>
          <option value="draft">Drafts</option>
          <option value="scheduled">Scheduled</option>
          <option value="expired">Expired</option>
          <option value="archived">Archived</option>
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="all">All Priorities</option>
          <option value="Normal">Normal</option>
          <option value="Important">Important</option>
          <option value="Urgent">Urgent</option>
          <option value="Emergency">Emergency</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto text-xs">
        {loading ? (
          <div className="p-10 text-center text-slate-500">Loading homepage updates...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-2 text-slate-500">
            <p className="font-semibold text-slate-700">No updates matched this filter.</p>
            <Link to="/admin/website/updates/create" className="text-blue-600 font-semibold hover:underline inline-block">
              + Create a new homepage update
            </Link>
          </div>
        ) : (
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
              <tr>
                <th className="p-3">Order</th>
                <th className="p-3">Update Title & Source</th>
                <th className="p-3">Category / Priority</th>
                <th className="p-3">Status & Dates</th>
                <th className="p-3 text-right">Workflow Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="p-3">
                    <div className="inline-flex items-center gap-1">
                      <button type="button" onClick={() => moveItem(idx, -1)} disabled={idx === 0} className="p-1 rounded hover:bg-slate-200 disabled:opacity-30">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => moveItem(idx, 1)} disabled={idx === items.length - 1} className="p-1 rounded hover:bg-slate-200 disabled:opacity-30">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="p-3 max-w-md">
                    <div className="font-bold text-slate-900">{item.title}</div>
                    <div className="text-[11px] text-slate-500 truncate">{item.short_description}</div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                      Source: {item.source_module || 'manual'} {item.is_pinned ? '• 📌 Pinned' : ''} {item.is_featured ? '• ★ Featured' : ''}
                    </div>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold text-[11px]">{item.category}</span>
                    <div className={`text-[10px] font-bold mt-1 uppercase ${item.priority === 'Emergency' ? 'text-rose-600' : item.priority === 'Urgent' ? 'text-amber-600' : 'text-slate-500'}`}>
                      {item.priority}
                    </div>
                  </td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      item.publication_status === 'published' ? 'bg-emerald-50 text-emerald-700' :
                      item.publication_status === 'scheduled' ? 'bg-blue-50 text-blue-700' :
                      item.publication_status === 'expired' ? 'bg-slate-200 text-slate-700' :
                      'bg-amber-50 text-amber-800'
                    }`}>
                      {item.publication_status}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {item.published_at ? `Pub: ${new Date(item.published_at).toLocaleDateString()}` : item.scheduled_at ? `Sched: ${new Date(item.scheduled_at).toLocaleDateString()}` : 'Unpublished'}
                    </div>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/website/updates/edit/${item.id}`)}
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-white text-slate-700"
                        title="Edit Update"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {item.publication_status !== 'published' ? (
                        <button
                          type="button"
                          onClick={() => handleAction(() => apiClient.post(`/homepage-updates/${item.id}/publish`), 'Published to homepage.')}
                          className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          title="Publish Live"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAction(() => apiClient.post(`/homepage-updates/${item.id}/unpublish`), 'Moved back to Draft.')}
                          className="p-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                          title="Unpublish"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleAction(() => apiClient.patch(`/homepage-updates/${item.id}/pin`, { is_pinned: !item.is_pinned }), item.is_pinned ? 'Unpinned.' : 'Pinned.')}
                        className={`p-1.5 rounded-lg border ${item.is_pinned ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-200 text-slate-600'}`}
                        title="Toggle Pin"
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(() => apiClient.patch(`/homepage-updates/${item.id}/feature`, { is_featured: !item.is_featured }), item.is_featured ? 'Unfeatured.' : 'Marked Featured.')}
                        className={`p-1.5 rounded-lg border ${item.is_featured ? 'bg-amber-500 text-white border-amber-500' : 'border-slate-200 text-slate-600'}`}
                        title="Toggle Featured"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                      {item.publication_status !== 'archived' ? (
                        <button
                          type="button"
                          onClick={() => handleAction(() => apiClient.delete(`/homepage-updates/${item.id}`), 'Archived update.')}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Archive"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAction(() => apiClient.post(`/homepage-updates/${item.id}/restore`), 'Restored archived update to Draft.')}
                          className="p-1.5 rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50"
                          title="Restore Archive"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default UpdatesDirectoryPage;
