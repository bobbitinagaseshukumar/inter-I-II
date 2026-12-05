import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Layers,
  Lock,
  Save,
  Search,
  Sparkles,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { MediaPickerModal } from '../../../../components/media/MediaPickerModal';

export const SeoPageAndContentEditorPage = ({ mode = 'pages' }) => {
  const [searchParams] = useSearchParams();
  const [pages, setPages] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(mode === 'homepage' ? '/' : searchParams.get('route') || '/');
  const [form, setForm] = useState(null);
  const [contentData, setContentData] = useState({ homepageSections: [], branches: [], mediaImages: [] });
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'content') {
        const res = await apiClient.get('/seo/content');
        setContentData(res?.data || { homepageSections: [], branches: [], mediaImages: [] });
      } else {
        const res = await apiClient.get('/seo/pages');
        const list = res?.data || [];
        setPages(list);
        const targetRoute = mode === 'homepage' ? '/' : searchParams.get('route') || selectedRoute || list[0]?.route_path || '/';
        const matched = list.find((p) => p.route_path === targetRoute) || list[0] || null;
        if (matched) {
          setSelectedRoute(matched.route_path);
          setForm({ ...matched });
        }
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load page SEO data' });
    } finally {
      setLoading(false);
    }
  }, [mode, searchParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectPage = (p) => {
    setSelectedRoute(p.route_path);
    setForm({ ...p });
    setNotice(null);
  };

  const handleSavePageSeo = async (e) => {
    e?.preventDefault?.();
    if (!form) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await apiClient.put('/seo/pages', form);
      const saved = res?.data?.pageSeo || form;
      const warns = res?.data?.warnings || [];
      setForm(saved);
      setNotice({
        type: warns.length ? 'warning' : 'success',
        message: warns.length ? warns.join(' ') : `Saved SEO configuration for ${saved.route_path} cleanly.`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save page SEO' });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleIndexing = async (pageRow) => {
    try {
      const nextIndex = pageRow.robots_directives?.index === false;
      const res = await apiClient.put('/seo/pages', {
        ...pageRow,
        robots_directives: { ...(pageRow.robots_directives || {}), index: nextIndex, follow: true },
      });
      const warns = res?.data?.warnings || [];
      setNotice({
        type: warns.length ? 'warning' : 'success',
        message: warns.length ? warns.join(' ') : `Updated indexing to ${nextIndex ? 'INDEX' : 'NOINDEX'} for ${pageRow.route_path}.`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Indexing update failed' });
    }
  };

  const handleSaveBranchSeo = async (branch) => {
    try {
      await apiClient.patch('/seo/content', {
        entity_type: 'branch',
        entity_id: branch.id,
        seo_title: branch.seo_title || '',
        seo_description: branch.seo_description || '',
        public_summary: branch.public_summary || '',
      });
      setNotice({ type: 'success', message: `Branch SEO updated for ${branch.name}` });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save branch SEO' });
    }
  };

  const handleSaveMediaAlt = async (img) => {
    try {
      await apiClient.patch('/seo/content', {
        entity_type: 'media_alt',
        entity_id: img.id,
        alt_text: img.alt_text || '',
        caption: img.caption || '',
      });
      setNotice({ type: 'success', message: `Saved image alt text for "${img.title}"` });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save media alt text' });
    }
  };

  const filteredPages = pages.filter((p) =>
    `${p.route_path} ${p.page_name} ${p.seo_title || ''}`.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const pageTitle =
    mode === 'homepage'
      ? 'Homepage SEO Control'
      : mode === 'content'
      ? 'Section, Branches & Image Alt Text SEO'
      : mode === 'indexing'
      ? 'Search Indexing & Portal Protection Matrix'
      : 'Page SEO Manager';

  if (loading && !form && mode !== 'content' && mode !== 'indexing') {
    return <div className="p-8 text-center text-sm text-slate-500">Loading Page SEO editor...</div>;
  }

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={pageTitle}
        subtitle="Configure per-route search titles, meta descriptions, canonical rules, image alt texts, and strict indexing policies."
        badge="Metadata & Content SEO"
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {mode === 'indexing' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 flex items-center gap-3 text-xs text-indigo-900">
            <Lock className="w-4 h-4 text-indigo-700 shrink-0" />
            <span>
              Security Enforcement: Private routes (<code className="font-mono">/login</code>, <code className="font-mono">/dashboard/*</code>, <code className="font-mono">/admin/*</code>, student marks & fee records) are permanently locked to <code className="font-mono">noindex, nofollow</code>.
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2 pr-4">Route</th>
                  <th className="py-2 pr-4">Page Name</th>
                  <th className="py-2 pr-4">Search Indexing</th>
                  <th className="py-2 pr-4">Sitemap</th>
                  <th className="py-2 pr-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pages.map((p) => {
                  const isIndexed = p.robots_directives?.index !== false;
                  return (
                    <tr key={p.route_path}>
                      <td className="py-2.5 pr-4 font-mono text-slate-700">{p.route_path}</td>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">{p.page_name}</td>
                      <td className="py-2.5 pr-4">
                        <span className={`px-2 py-0.5 rounded font-bold ${isIndexed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                          {isIndexed ? 'index, follow' : 'noindex'}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4">{p.sitemap_enabled ? 'Yes' : 'No'}</td>
                      <td className="py-2.5 pr-4">
                        <button
                          type="button"
                          onClick={() => handleQuickToggleIndexing(p)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50"
                        >
                          Switch to {isIndexed ? 'noindex' : 'index'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'content' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Homepage Section Structure Alignment</h3>
              <Link to="/admin/website/homepage/sections" className="text-xs font-semibold text-blue-600">
                Edit Homepage Headings in CMS →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {contentData.homepageSections.map((s) => (
                <div key={s.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                  <p className="font-bold text-slate-900">{s.display_name || s.section_key}</p>
                  <p className="text-slate-600 truncate mt-0.5">{s.heading || 'No H2/Heading configured'}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Academic Stream & Branch SEO Overrides</h3>
            <div className="space-y-4">
              {contentData.branches.map((b, idx) => (
                <div key={b.id} className="rounded-lg border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-3">
                    <p className="text-xs font-bold text-slate-900">{b.display_name || b.name}</p>
                    <code className="text-[11px] text-slate-500">/academics/branches/{b.public_slug || b.code}</code>
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Course SEO Title</label>
                    <input
                      type="text"
                      value={b.seo_title || ''}
                      onChange={(e) => {
                        const copy = [...contentData.branches];
                        copy[idx] = { ...b, seo_title: e.target.value };
                        setContentData({ ...contentData, branches: copy });
                      }}
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Course SEO Description</label>
                    <input
                      type="text"
                      value={b.seo_description || ''}
                      onChange={(e) => {
                        const copy = [...contentData.branches];
                        copy[idx] = { ...b, seo_description: e.target.value };
                        setContentData({ ...contentData, branches: copy });
                      }}
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <button
                      type="button"
                      onClick={() => handleSaveBranchSeo(contentData.branches[idx])}
                      className="w-full rounded bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Image Alt Text Optimization Queue</h3>
            <div className="divide-y divide-slate-100">
              {contentData.mediaImages.slice(0, 20).map((img, idx) => (
                <div key={img.id} className="py-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  <div className="md:col-span-4 flex items-center gap-3">
                    <img src={img.url} alt={img.alt_text || img.title} className="w-12 h-12 rounded object-cover border border-slate-200 bg-slate-100" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{img.title}</p>
                      <span className="text-[11px] text-slate-500">{img.width || '?'}×{img.height || '?'} px</span>
                    </div>
                  </div>
                  <div className="md:col-span-6">
                    <input
                      type="text"
                      value={img.alt_text || ''}
                      placeholder="Describe this campus photo cleanly for search & screen readers..."
                      onChange={(e) => {
                        const copy = [...contentData.mediaImages];
                        copy[idx] = { ...img, alt_text: e.target.value };
                        setContentData({ ...contentData, mediaImages: copy });
                      }}
                      className={`w-full rounded border px-2.5 py-1.5 text-xs ${!img.alt_text ? 'border-amber-400 bg-amber-50/40' : 'border-slate-300'}`}
                    />
                  </div>
                  <div className="md:col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleSaveMediaAlt(contentData.mediaImages[idx])}
                      className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Update Alt
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {(mode === 'homepage' || mode === 'pages') && form && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {mode === 'pages' && (
            <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 h-fit">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter public routes..."
                  className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
                {filteredPages.map((p) => (
                  <button
                    key={p.route_path}
                    type="button"
                    onClick={() => handleSelectPage(p)}
                    className={`w-full text-left py-2.5 px-2.5 rounded-lg transition-colors ${
                      selectedRoute === p.route_path ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <p className="text-xs font-bold truncate">{p.page_name}</p>
                    <p className={`text-[11px] font-mono truncate ${selectedRoute === p.route_path ? 'text-slate-300' : 'text-slate-500'}`}>
                      {p.route_path}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={handleSavePageSeo}
            className={`${mode === 'pages' ? 'lg:col-span-8' : 'lg:col-span-12'} rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{form.page_name} Metadata Editor</h3>
                <code className="text-xs font-mono text-blue-700">{form.route_path}</code>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/admin/website/seo/preview?path=${encodeURIComponent(form.route_path)}`}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Open Search & Social Preview →
                </Link>
              </div>
            </div>

            {form.route_path === '/' && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900 flex items-center justify-between gap-2">
                <span>Homepage H1 and Hero content remain editable via the Hero Section Editor. Keep SEO Title aligned cleanly.</span>
                <Link to="/admin/website/homepage/hero" className="underline font-bold shrink-0">Edit Hero H1</Link>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">SEO Page Title (`&lt;title&gt;`)</label>
                <span className={`text-[11px] font-mono ${(form.seo_title || '').length > 65 ? 'text-amber-600' : 'text-slate-500'}`}>
                  {(form.seo_title || '').length} / 60 chars recommended
                </span>
              </div>
              <input
                type="text"
                value={form.seo_title || ''}
                onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">Meta Description</label>
                <span className={`text-[11px] font-mono ${(form.meta_description || '').length > 165 ? 'text-amber-600' : 'text-slate-500'}`}>
                  {(form.meta_description || '').length} / 155 chars recommended
                </span>
              </div>
              <textarea
                rows={3}
                value={form.meta_description || ''}
                onChange={(e) => setForm({ ...form, meta_description: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Primary Focus Keyword</label>
                <input
                  type="text"
                  value={form.focus_keyword || ''}
                  onChange={(e) => setForm({ ...form, focus_keyword: e.target.value })}
                  placeholder="e.g. MPC Intermediate College Admissions"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Meta Keywords (Comma-separated)</label>
                <input
                  type="text"
                  value={form.keywords || ''}
                  onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Canonical URL Override (Optional)</label>
                <input
                  type="text"
                  value={form.canonical_url || ''}
                  onChange={(e) => setForm({ ...form, canonical_url: e.target.value })}
                  placeholder="Leave blank for automatic self-canonical"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Social Share Image (Open Graph / Twitter)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.social_image_url || ''}
                    onChange={(e) => setForm({ ...form, social_image_url: e.target.value, social_image_id: null })}
                    placeholder="Inherits Global OG image if blank"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setMediaOpen(true)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
                  >
                    Pick Image
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={form.robots_directives?.index !== false}
                  onChange={(e) =>
                    setForm({ ...form, robots_directives: { ...(form.robots_directives || {}), index: e.target.checked } })
                  }
                />
                Allow Search Engine Indexing (`index`)
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={form.robots_directives?.follow !== false}
                  onChange={(e) =>
                    setForm({ ...form, robots_directives: { ...(form.robots_directives || {}), follow: e.target.checked } })
                  }
                />
                Follow Page Links (`follow`)
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={form.sitemap_enabled !== false}
                  onChange={(e) => setForm({ ...form, sitemap_enabled: e.target.checked })}
                />
                Include in XML Sitemap
              </label>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving Metadata...' : 'Save Page SEO'}
              </button>
            </div>
          </form>
        </div>
      )}

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        sectionKey="seo_page"
        fieldKey="social_image_url"
        title={`Pick Social Share Image for ${form?.page_name || 'Page'}`}
        onSelectMedia={(picked) => {
          setForm((prev) => ({
            ...prev,
            social_image_id: picked.media_asset_id || null,
            social_image_url: picked.image_url,
          }));
          setMediaOpen(false);
        }}
      />
    </div>
  );
};

export default SeoPageAndContentEditorPage;
