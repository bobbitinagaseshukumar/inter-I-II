import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';

const MODE_META = {
  all: { title: 'All Website Pages', subtitle: 'Manage every public website page, live status, drafts, and templates.' },
  create: { title: 'Create New Website Page', subtitle: 'Launch a new public page from a validated template with unique URL routing.' },
  drafts: { title: 'Draft Pages', subtitle: 'Pages and edits currently staged in Draft before live publication.' },
  published: { title: 'Published Pages', subtitle: 'Pages actively published and visible to visitors across your college website.' },
  scheduled: { title: 'Scheduled Pages', subtitle: 'Pages queued for automatic publication at an approved future timestamp.' },
  archived: { title: 'Archived Pages', subtitle: 'Retired or hidden custom pages preserved safely for auditing.' },
  templates: { title: 'Reusable Page Templates', subtitle: '10 pre-structured institutional page templates compatible with Custom Section Builder blocks.' },
};

const STATUS_BADGE = {
  PUBLISHED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-300',
  SCHEDULED: 'bg-blue-50 text-blue-700 border-blue-200',
  SUBMITTED: 'bg-amber-50 text-amber-800 border-amber-200',
  APPROVED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  ARCHIVED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const PublicPagesDirectoryPage = ({ mode = 'all' }) => {
  const navigate = useNavigate();
  const [pages, setPages] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [createForm, setCreateForm] = useState({
    title: '',
    slug: '',
    page_type: 'custom',
    template_key: 'general_information',
    summary: '',
    show_in_menu: false,
    parent_page_id: '',
  });

  const meta = MODE_META[mode] || MODE_META.all;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, tRes] = await Promise.all([
        apiClient.get('/cms/pages'),
        apiClient.get('/cms/page-templates'),
      ]);
      setPages(Array.isArray(pRes?.data) ? pRes.data : []);
      setTemplates(Array.isArray(tRes?.data) ? tRes.data : []);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load public pages' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = pages.filter((p) => {
    if (mode === 'drafts' && p.status !== 'DRAFT' && !p.has_unpublished_draft) return false;
    if (mode === 'published' && p.status !== 'PUBLISHED') return false;
    if (mode === 'scheduled' && p.status !== 'SCHEDULED') return false;
    if (mode === 'archived' && p.status !== 'ARCHIVED') return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return p.title?.toLowerCase().includes(q) || p.slug?.toLowerCase().includes(q);
    }
    return true;
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const slugVal =
        createForm.slug.trim() ||
        createForm.title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');
      const res = await apiClient.post('/cms/pages', {
        ...createForm,
        slug: slugVal,
        parent_page_id: createForm.parent_page_id || null,
      });
      setNotice({ type: 'success', message: `Created page "${res?.data?.title}" as Draft.` });
      if (res?.data?.id) {
        navigate(`/admin/website/public-pages/editor/${res.data.id}`);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Failed to create page' });
    }
  };

  const handleDuplicate = async (id) => {
    try {
      const res = await apiClient.post(`/cms/pages/${id}/duplicate`);
      setNotice({ type: 'success', message: `Duplicated as draft "/${res?.data?.slug}".` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Duplicate failed' });
    }
  };

  const handleQuickStatus = async (id, status) => {
    try {
      await apiClient.patch(`/cms/pages/${id}/status`, { status });
      setNotice({ type: 'success', message: `Page status updated to ${status}.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Status update failed' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Management • Public Pages"
        title={meta.title}
        subtitle={meta.subtitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/website/public-pages/create"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" /> Create New Page
            </Link>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {mode === 'create' && (
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs max-w-3xl">
          <h2 className="text-sm font-bold text-slate-900">Page Identity &amp; Template</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Page Title *</label>
              <input
                required
                placeholder="e.g. Scholarship Policy"
                value={createForm.title}
                onChange={(e) => setCreateForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">URL Slug *</label>
              <input
                placeholder="e.g. scholarship-policy (auto-generated if blank)"
                value={createForm.slug}
                onChange={(e) => setCreateForm((p) => ({ ...p, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Template</label>
              <select
                value={createForm.template_key}
                onChange={(e) => setCreateForm((p) => ({ ...p, template_key: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                {templates.map((t) => (
                  <option key={t.key} value={t.key}>{t.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Page Category</label>
              <select
                value={createForm.page_type}
                onChange={(e) => setCreateForm((p) => ({ ...p, page_type: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="custom">Custom Page</option>
                <option value="about">About &amp; Institution</option>
                <option value="academics">Academics</option>
                <option value="admissions">Admissions</option>
                <option value="facilities">Facilities</option>
                <option value="student_life">Campus Life</option>
                <option value="legal">Legal / Compliance</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Parent Page (Optional)</label>
              <select
                value={createForm.parent_page_id}
                onChange={(e) => setCreateForm((p) => ({ ...p, parent_page_id: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="">None (Top-Level Page)</option>
                {pages.map((p) => <option key={p.id} value={p.id}>{p.title} (/{p.slug})</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={createForm.show_in_menu}
                onChange={(e) => setCreateForm((p) => ({ ...p, show_in_menu: e.target.checked }))}
              />
              <span className="font-semibold text-slate-700">Include in public navigation menu</span>
            </label>
          </div>
          <div className="space-y-1">
            <label className="font-semibold text-slate-700">Subtitle / Summary</label>
            <textarea
              rows={2}
              value={createForm.summary}
              onChange={(e) => setCreateForm((p) => ({ ...p, summary: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700">
            Create Draft &amp; Open Editor →
          </button>
        </form>
      )}

      {mode === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((t) => (
            <div key={t.key} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded uppercase mb-2">
                  <Sparkles className="w-3 h-3" /> {t.layout}
                </div>
                <h3 className="text-sm font-bold text-slate-900">{t.name}</h3>
                <p className="text-xs text-slate-600 mt-1">{t.description}</p>
                <div className="text-[11px] text-slate-400 mt-2">{t.starterSections?.length || 0} starter sections included</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreateForm((p) => ({ ...p, template_key: t.key }));
                  navigate('/admin/website/public-pages/create');
                }}
                className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                Use Template
              </button>
            </div>
          ))}
        </div>
      )}

      {mode !== 'create' && mode !== 'templates' && (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pages by title or /slug..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">{filtered.length} page(s)</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border">Loading public pages...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 bg-white rounded-2xl border">No pages matched this view.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((p) => (
                <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-xs">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${STATUS_BADGE[p.status] || STATUS_BADGE.DRAFT}`}>
                        {p.status}
                      </span>
                      {p.has_unpublished_draft && (
                        <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                          Pending Draft Changes
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{p.title}</h3>
                    <div className="text-[11px] font-mono text-slate-500">/{p.slug} • v{p.version_number}</div>
                    {p.summary && <p className="text-xs text-slate-600 line-clamp-2">{p.summary}</p>}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-3 border-t border-slate-100 text-[11px]">
                    <Link
                      to={`/admin/website/public-pages/editor/${p.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700"
                    >
                      <Edit3 className="w-3 h-3" /> Edit
                    </Link>
                    <Link
                      to={`/admin/website/public-pages/sections/${p.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Layers className="w-3 h-3" /> Sections
                    </Link>
                    <Link
                      to={`/admin/website/public-pages/preview/${p.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="w-3 h-3" /> Preview
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(p.id)}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                      title="Duplicate Page"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    {p.status !== 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(p.id, 'PUBLISHED')}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-emerald-600 text-white font-semibold"
                        title="Publish Live"
                      >
                        <Rocket className="w-3 h-3" />
                      </button>
                    )}
                    {p.status === 'PUBLISHED' && (
                      <a
                        href={p.slug === 'about' || p.slug === 'academics' || p.slug === 'privacy-policy' || p.slug === 'terms-and-conditions' ? `/${p.slug}` : `/pages/${p.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded border border-slate-200 text-blue-600 hover:bg-blue-50"
                        title="Open Public URL"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {p.status !== 'ARCHIVED' && !p.is_system && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(p.id, 'ARCHIVED')}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                        title="Archive Page"
                      >
                        <Archive className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default PublicPagesDirectoryPage;
