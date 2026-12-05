import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  History,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';
import HomepageCmsStudio from './HomepageCmsStudio';

const STATUS_BADGES = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-300',
  SUBMITTED: 'bg-amber-50 text-amber-800 border-amber-300',
  APPROVED: 'bg-indigo-50 text-indigo-800 border-indigo-300',
  PUBLISHED: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  SCHEDULED: 'bg-blue-50 text-blue-800 border-blue-300',
  ARCHIVED: 'bg-rose-50 text-rose-700 border-rose-300',
};

const CmsOverviewPagesBuilderInner = ({ mode = 'dashboard' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [pages, setPages] = useState([]);
  const [sections, setSections] = useState([]);
  const [selectedPageId, setSelectedPageId] = useState('');
  const [pageDetail, setPageDetail] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');

  const [newPage, setNewPage] = useState({
    title: '',
    slug: '',
    page_type: 'custom',
    template: 'standard',
    summary: '',
    content_html: '<p>Enter page content here...</p>',
  });
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [editorForm, setEditorForm] = useState({
    title: '',
    slug: '',
    summary: '',
    content_html: '',
    seo_title: '',
    seo_description: '',
    no_index: false,
    show_in_menu: false,
    sections_json: [],
    change_note: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'dashboard') {
        const res = await apiClient.get('/cms/dashboard');
        setStats(res?.data || null);
      } else if (mode === 'homepage') {
        const res = await apiClient.get('/cms/homepage-sections');
        setSections(Array.isArray(res?.data) ? res.data : []);
      } else {
        const res = await apiClient.get('/cms/pages');
        const list = Array.isArray(res?.data) ? res.data : [];
        setPages(list);
        if (!selectedPageId && list.length > 0) {
          setSelectedPageId(list[0].id);
        }
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load CMS workspace data' });
    } finally {
      setLoading(false);
    }
  }, [mode, selectedPageId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if ((mode === 'page-builder' || mode === 'revisions') && selectedPageId) {
      apiClient
        .get(`/cms/pages/${selectedPageId}`)
        .then((res) => {
          const d = res?.data;
          if (!d) return;
          setPageDetail(d);
          setEditorForm({
            title: d.title || '',
            slug: d.slug || '',
            summary: d.summary || '',
            content_html: d.content_html || '',
            seo_title: d.seo_title || '',
            seo_description: d.seo_description || '',
            no_index: Boolean(d.no_index),
            show_in_menu: Boolean(d.show_in_menu),
            sections_json: Array.isArray(d.sections_json) ? d.sections_json : [],
            change_note: '',
          });
        })
        .catch(() => {});
    }
  }, [mode, selectedPageId]);

  const handleCreatePage = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/cms/pages', newPage);
      setNotice({ type: 'success', message: `Draft page "${res?.data?.title}" created.` });
      setShowCreateModal(false);
      setNewPage({ title: '', slug: '', page_type: 'custom', template: 'standard', summary: '', content_html: '<p>Enter page content...</p>' });
      if (res?.data?.id) setSelectedPageId(res.data.id);
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to create page' });
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await apiClient.patch(`/cms/pages/${id}/status`, { status });
      setNotice({ type: 'success', message: `Page transitioned to ${status}.` });
      loadData();
      if (selectedPageId === id) {
        const res = await apiClient.get(`/cms/pages/${id}`);
        setPageDetail(res?.data || null);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Transition failed' });
    }
  };

  const handleDeletePage = async (id) => {
    if (!window.confirm('Delete this custom page permanently?')) return;
    try {
      await apiClient.delete(`/cms/pages/${id}`);
      setNotice({ type: 'success', message: 'Page deleted.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Cannot delete page' });
    }
  };

  const handleSaveBuilder = async (e) => {
    e.preventDefault();
    if (!selectedPageId) return;
    try {
      const res = await apiClient.patch(`/cms/pages/${selectedPageId}`, editorForm);
      setNotice({ type: 'success', message: `Saved v${res?.data?.version_number || ''} with immutable revision snapshot.` });
      const fresh = await apiClient.get(`/cms/pages/${selectedPageId}`);
      setPageDetail(fresh?.data || null);
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Save failed' });
    }
  };

  const handleRestoreRevision = async (revisionId) => {
    if (!selectedPageId) return;
    try {
      await apiClient.post(`/cms/pages/${selectedPageId}/revisions/${revisionId}/restore`);
      setNotice({ type: 'success', message: 'Revision restored as a new version.' });
      const fresh = await apiClient.get(`/cms/pages/${selectedPageId}`);
      setPageDetail(fresh?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Restore failed' });
    }
  };

  const addBuilderBlock = (type) => {
    const id = `blk-${Date.now()}`;
    const defaults = {
      hero_banner: { id, type, title: 'Section Headline', subtitle: 'Supporting institutional summary.' },
      feature_cards: { id, type, title: 'Highlights', items: [{ title: 'Key Pillar', description: 'Details here.' }] },
      stats_strip: { id, type, title: 'Institutional Metrics' },
      branches_showcase: { id, type, title: 'Academic Branches' },
      text: { id, type, title: 'Content Block', body: 'Write informative text here.' },
    };
    setEditorForm((prev) => ({
      ...prev,
      sections_json: [...(prev.sections_json || []), defaults[type] || defaults.text],
    }));
  };

  const updateHomepageSection = async (sec, patch) => {
    try {
      await apiClient.patch(`/cms/homepage-sections/${sec.section_key}`, patch);
      setNotice({ type: 'success', message: `Updated homepage section "${sec.display_name}".` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to update section' });
    }
  };

  const filteredPages = pages.filter((p) => filterStatus === 'all' || p.status === filterStatus);

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={
          mode === 'dashboard'
            ? 'Website CMS Command Center'
            : mode === 'pages'
            ? 'CMS Pages & Publishing Workflow'
            : mode === 'page-builder'
            ? 'Visual Page & Section Builder'
            : mode === 'revisions'
            ? 'Page Version History & Rollback'
            : 'Homepage Section Orchestrator'
        }
        subtitle="Real-time institutional CMS connected directly to public website pages, SEO, navigation, and ERP data."
        actions={
          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="w-3.5 h-3.5" /> View Live Site
            </a>
            {(mode === 'pages' || mode === 'dashboard') && (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> New CMS Page
              </button>
            )}
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {mode === 'dashboard' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Published Pages', value: stats.pages?.published || 0, sub: `${stats.pages?.draft || 0} drafts` },
              { label: 'Navigation Links', value: stats.navigationCount || 0, sub: 'Header & Dropdowns' },
              { label: 'Active Banners', value: stats.activeBanners || 0, sub: 'Hero & Announcements' },
              { label: 'Media Assets', value: stats.mediaPublished || 0, sub: `${stats.publishedAlbums || 0} Albums` },
              { label: 'Open Enquiries', value: stats.enquiries?.new || 0, sub: `${stats.enquiries?.total || 0} Total` },
            ].map((k) => (
              <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                <div className="text-xs font-semibold text-slate-500">{k.label}</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">{k.value}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{k.sub}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[
              { title: 'Manage Pages & Workflow', to: '/admin/website/pages', desc: 'Create drafts, approve submissions, publish or archive pages.' },
              { title: 'Visual Page Builder', to: '/admin/website/page-builder', desc: 'Compose structured JSON sections and sanitized HTML safely.' },
              { title: 'Contact Enquiries Inbox', to: '/admin/website/contact', desc: 'Review prospective parent & admission requests.' },
              { title: 'Navigation & Menus', to: '/admin/website/navigation', desc: 'Customize top header menus, sub-items, and ordering.' },
              { title: 'Homepage Sections', to: '/admin/website/homepage', desc: 'Reorder, rename, or hide homepage bands live.' },
              { title: 'SEO & Sitemap Settings', to: '/admin/website/seo', desc: 'Configure meta defaults, robots indexability, and 301 redirects.' },
            ].map((card) => (
              <Link key={card.to} to={card.to} className="p-5 bg-white rounded-xl border border-slate-200 hover:border-blue-400 transition-colors">
                <div className="text-sm font-bold text-slate-900">{card.title}</div>
                <p className="text-xs text-slate-600 mt-1">{card.desc}</p>
              </Link>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" /> Recent Website CMS Activity
            </h3>
            <div className="divide-y divide-slate-100">
              {(stats.recentActivity || []).map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{log.actor_name}</span>{' '}
                    <span className="text-slate-600">— {log.summary}</span>
                  </div>
                  <span className="text-slate-400 shrink-0">{new Date(log.created_at).toLocaleString()}</span>
                </div>
              ))}
              {(!stats.recentActivity || stats.recentActivity.length === 0) && (
                <p className="text-xs text-slate-500 py-4">No recent CMS modifications recorded yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {mode === 'pages' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {['all', 'PUBLISHED', 'DRAFT', 'SUBMITTED', 'APPROVED', 'ARCHIVED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                    filterStatus === st ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2.5 px-3">Title & Slug</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Version</th>
                  <th className="py-2.5 px-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPages.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{p.title}</div>
                      <div className="font-mono text-[11px] text-slate-500">/pages/{p.slug}</div>
                    </td>
                    <td className="py-3 px-3 capitalize">{p.page_type}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGES[p.status] || ''}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono">v{p.version_number}</td>
                    <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                      {p.status !== 'PUBLISHED' && (
                        <button type="button" onClick={() => handleStatusChange(p.id, 'PUBLISHED')} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">
                          Publish
                        </button>
                      )}
                      {p.status === 'DRAFT' && (
                        <button type="button" onClick={() => handleStatusChange(p.id, 'SUBMITTED')} className="px-2.5 py-1 rounded bg-amber-500 text-white font-semibold">
                          Submit
                        </button>
                      )}
                      {p.status === 'PUBLISHED' && (
                        <button type="button" onClick={() => handleStatusChange(p.id, 'ARCHIVED')} className="px-2.5 py-1 rounded bg-slate-200 text-slate-800 font-semibold">
                          Archive
                        </button>
                      )}
                      {!p.is_system && (
                        <button type="button" onClick={() => handleDeletePage(p.id)} className="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold">
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'page-builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900">Select Page to Edit</h3>
            <div className="space-y-1.5 max-h-[60vh] overflow-y-auto">
              {pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPageId(p.id)}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                    selectedPageId === p.id ? 'bg-blue-50 border-blue-400 text-blue-900' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold truncate">{p.title}</div>
                  <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500">
                    <span>/{p.slug}</span>
                    <span>{p.status}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSaveBuilder} className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">{editorForm.title || 'Page Builder'}</h3>
                {pageDetail && <span className="text-xs text-slate-500">Current Version: v{pageDetail.version_number} • Status: {pageDetail.status}</span>}
              </div>
              <div className="flex gap-2">
                {pageDetail && pageDetail.status !== 'PUBLISHED' && (
                  <button type="button" onClick={() => handleStatusChange(pageDetail.id, 'PUBLISHED')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                    Publish Live
                  </button>
                )}
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                  <Save className="w-3.5 h-3.5" /> Save Revision
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Page Title</label>
                <input value={editorForm.title} onChange={(e) => setEditorForm({ ...editorForm, title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">URL Slug</label>
                <input value={editorForm.slug} onChange={(e) => setEditorForm({ ...editorForm, slug: e.target.value })} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300" />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Summary / Lead Copy</label>
              <textarea rows={2} value={editorForm.summary} onChange={(e) => setEditorForm({ ...editorForm, summary: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-700">Structured Builder Blocks ({editorForm.sections_json?.length || 0})</label>
                <div className="flex flex-wrap gap-1">
                  {['hero_banner', 'feature_cards', 'stats_strip', 'text'].map((t) => (
                    <button key={t} type="button" onClick={() => addBuilderBlock(t)} className="px-2 py-1 rounded bg-slate-100 hover:bg-blue-50 text-[11px] font-semibold text-slate-700">
                      + {t.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2.5">
                {(editorForm.sections_json || []).map((blk, idx) => (
                  <div key={blk.id || idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase text-blue-700">{blk.type}</span>
                      <button
                        type="button"
                        onClick={() => setEditorForm((prev) => ({ ...prev, sections_json: prev.sections_json.filter((_, i) => i !== idx) }))}
                        className="text-xs text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      placeholder="Block heading"
                      value={blk.title || ''}
                      onChange={(e) => {
                        const copy = [...editorForm.sections_json];
                        copy[idx] = { ...copy[idx], title: e.target.value };
                        setEditorForm({ ...editorForm, sections_json: copy });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white"
                    />
                    {blk.body !== undefined && (
                      <textarea
                        rows={2}
                        value={blk.body}
                        onChange={(e) => {
                          const copy = [...editorForm.sections_json];
                          copy[idx] = { ...copy[idx], body: e.target.value };
                          setEditorForm({ ...editorForm, sections_json: copy });
                        }}
                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Rich HTML Body (Auto-sanitized server-side)</label>
              <textarea rows={5} value={editorForm.content_html} onChange={(e) => setEditorForm({ ...editorForm, content_html: e.target.value })} className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">SEO Title</label>
                <input value={editorForm.seo_title} onChange={(e) => setEditorForm({ ...editorForm, seo_title: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Revision Change Note</label>
                <input placeholder="e.g. Updated campus info" value={editorForm.change_note} onChange={(e) => setEditorForm({ ...editorForm, change_note: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
              </div>
            </div>
          </form>
        </div>
      )}

      {mode === 'revisions' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-bold text-slate-700">Select Page:</label>
            <select value={selectedPageId} onChange={(e) => setSelectedPageId(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white">
              {pages.map((p) => (
                <option key={p.id} value={p.id}>{p.title} (/pages/{p.slug})</option>
              ))}
            </select>
          </div>

          <div className="divide-y divide-slate-100">
            {(pageDetail?.revisions || []).map((rev) => (
              <div key={rev.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700">v{rev.version_number}</span>
                    <span className="text-sm font-bold text-slate-900">{rev.title}</span>
                    <span className="text-xs text-slate-500">({rev.status_snapshot})</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">{rev.change_note || 'Content update'} • By {rev.created_by_name || 'Admin'} on {new Date(rev.created_at).toLocaleString()}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestoreRevision(rev.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restore This Version
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'homepage' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {sections.map((sec) => (
            <div key={sec.section_key} className="p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">#{sec.display_order}</span>
                  <h3 className="text-sm font-bold text-slate-900">{sec.display_name}</h3>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${sec.is_visible ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {sec.is_visible ? 'Visible' : 'Hidden'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{sec.heading} — {sec.subheading}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => updateHomepageSection(sec, { display_order: Math.max(1, sec.display_order - 1) })}
                  className="p-1.5 rounded border border-slate-200 hover:bg-slate-50"
                  title="Move up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateHomepageSection(sec, { display_order: sec.display_order + 1 })}
                  className="p-1.5 rounded border border-slate-200 hover:bg-slate-50"
                  title="Move down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateHomepageSection(sec, { is_visible: !sec.is_visible })}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    sec.is_visible ? 'bg-slate-100 text-slate-800' : 'bg-blue-600 text-white'
                  }`}
                >
                  {sec.is_visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {sec.is_visible ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-[1500] bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreatePage} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Create New CMS Page (Draft)</h3>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Page Title *</label>
              <input
                required
                value={newPage.title}
                onChange={(e) => {
                  const title = e.target.value;
                  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
                  setNewPage((prev) => ({ ...prev, title, slug: prev.slug || slug }));
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Slug *</label>
                <input required value={newPage.slug} onChange={(e) => setNewPage({ ...newPage, slug: e.target.value })} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Page Type</label>
                <select value={newPage.page_type} onChange={(e) => setNewPage({ ...newPage, page_type: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white">
                  <option value="custom">Custom Page</option>
                  <option value="about">About</option>
                  <option value="academics">Academics</option>
                  <option value="admissions">Admissions</option>
                  <option value="student_life">Student Life</option>
                  <option value="legal">Legal</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Summary</label>
              <textarea rows={2} value={newPage.summary} onChange={(e) => setNewPage({ ...newPage, summary: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">Create Draft</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const CmsOverviewPagesBuilderWorkspace = ({ mode = 'dashboard', ...rest }) =>
  mode === 'homepage' ? <HomepageCmsStudio /> : <CmsOverviewPagesBuilderInner mode={mode} {...rest} />;

export default CmsOverviewPagesBuilderWorkspace;
