import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Code2,
  Globe,
  Image as ImageIcon,
  Monitor,
  Save,
  Share2,
  Smartphone,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { MediaPickerModal } from '../../../../components/media/MediaPickerModal';

export const SeoPreviewAndSocialStudioPage = ({ mode = 'search-preview' }) => {
  const [searchParams] = useSearchParams();
  const [pages, setPages] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(searchParams.get('path') || '/');
  const [pageForm, setPageForm] = useState(null);
  const [livePreview, setLivePreview] = useState(null);
  const [serpDevice, setSerpDevice] = useState('desktop');
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadRoute = useCallback(async (targetPath) => {
    try {
      const [listRes, prevRes] = await Promise.all([
        apiClient.get('/seo/pages'),
        apiClient.get('/seo/preview', { params: { path: targetPath } }),
      ]);
      const list = listRes?.data || [];
      setPages(list);
      const matched = list.find((p) => p.route_path === targetPath) || list[0] || null;
      setPageForm(matched ? { ...matched } : null);
      setLivePreview(prevRes?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load SEO preview studio' });
    }
  }, []);

  useEffect(() => {
    loadRoute(selectedRoute);
  }, [loadRoute, selectedRoute]);

  const handleSaveChanges = async (e) => {
    e?.preventDefault?.();
    if (!pageForm) return;
    setSaving(true);
    setNotice(null);
    try {
      await apiClient.put('/seo/pages', pageForm);
      setNotice({ type: 'success', message: `Saved social & structured metadata for ${pageForm.route_path}.` });
      await loadRoute(pageForm.route_path);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save social/schema settings' });
    } finally {
      setSaving(false);
    }
  };

  const modeTitles = {
    'search-preview': 'Search Engine Result Preview (SERP Estimator)',
    social: 'Social Sharing Metadata Settings',
    'open-graph': 'Open Graph Images & Link Cards',
    twitter: 'Twitter / X Card Studio',
    'structured-data': 'Structured Data (Schema.org JSON-LD) Manager',
  };

  const effectiveTitle = pageForm?.social_title || pageForm?.seo_title || livePreview?.title || 'College Portal';
  const effectiveDesc = pageForm?.social_description || pageForm?.meta_description || livePreview?.description || '';
  const effectiveImg = pageForm?.social_image_url || livePreview?.og?.image || '';
  const cfg = pageForm?.structured_data_config || {};

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={modeTitles[mode] || 'Search & Social Studio'}
        subtitle="Preview how links appear in Google Search, WhatsApp, LinkedIn, and X/Twitter, and configure verified JSON-LD schema."
        badge="SERP & Social Studio"
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold text-slate-700">Inspecting Public Page:</label>
          <select
            value={selectedRoute}
            onChange={(e) => setSelectedRoute(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
          >
            {pages.map((p) => (
              <option key={p.route_path} value={p.route_path}>
                {p.page_name} ({p.route_path})
              </option>
            ))}
          </select>
        </div>
        {mode === 'search-preview' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSerpDevice('desktop')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold ${
                serpDevice === 'desktop' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setSerpDevice('mobile')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold ${
                serpDevice === 'mobile' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Mobile
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-5">
          {/* Simulated Google SERP Estimate */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Google Search Snippet Simulation</h3>
              <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-medium">
                Visual estimate (not guaranteed live ranking)
              </span>
            </div>
            <div className={`rounded-xl border border-slate-200 bg-white p-4 ${serpDevice === 'mobile' ? 'max-w-[360px] mx-auto' : ''}`}>
              <p className="text-xs text-slate-600 truncate">{livePreview?.canonicalUrl || `https://collegeportal.edu${selectedRoute}`}</p>
              <h4 className="text-lg font-medium text-[#1a0dab] hover:underline mt-0.5 line-clamp-1">
                {pageForm?.seo_title || livePreview?.title || 'Untitled Page'}
              </h4>
              <p className="text-xs text-[#4d5156] mt-1 leading-relaxed line-clamp-2">
                {pageForm?.meta_description || livePreview?.description || 'No description configured yet.'}
              </p>
            </div>
          </div>

          {/* Open Graph / WhatsApp / X Social Card Preview */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {mode === 'twitter' ? 'X / Twitter Card Preview' : 'Open Graph / WhatsApp / LinkedIn Share Card'}
            </h3>
            <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 max-w-md">
              {effectiveImg ? (
                <img src={effectiveImg} alt={effectiveTitle} className="w-full h-44 object-cover bg-slate-200" />
              ) : (
                <div className="w-full h-36 bg-slate-200 flex items-center justify-center text-xs text-slate-500">
                  No Open Graph image configured
                </div>
              )}
              <div className="p-3 bg-white border-t border-slate-200">
                <p className="text-[11px] uppercase text-slate-400 font-semibold">{livePreview?.og?.siteName || 'Apex College'}</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5 line-clamp-1">{effectiveTitle}</p>
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{effectiveDesc}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-5">
          {pageForm && mode !== 'structured-data' && (
            <form onSubmit={handleSaveChanges} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Edit Social Card Fields ({pageForm.route_path})</h3>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Social Share Title (`og:title` / `twitter:title`)</label>
                <input
                  type="text"
                  value={pageForm.social_title || ''}
                  onChange={(e) => setPageForm({ ...pageForm, social_title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Social Share Description</label>
                <textarea
                  rows={3}
                  value={pageForm.social_description || ''}
                  onChange={(e) => setPageForm({ ...pageForm, social_description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Open Graph Type</label>
                  <select
                    value={pageForm.og_type || 'website'}
                    onChange={(e) => setPageForm({ ...pageForm, og_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="website">website</option>
                    <option value="article">article</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Twitter / X Card Type</label>
                  <select
                    value={pageForm.twitter_card || 'summary_large_image'}
                    onChange={(e) => setPageForm({ ...pageForm, twitter_card: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="summary_large_image">summary_large_image</option>
                    <option value="summary">summary</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Share Preview Image URL (1200×630 recommended)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={pageForm.social_image_url || ''}
                    onChange={(e) => setPageForm({ ...pageForm, social_image_url: e.target.value, social_image_id: null })}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setMediaOpen(true)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
                  >
                    Media Library
                  </button>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Social Metadata'}
                </button>
              </div>
            </form>
          )}

          {pageForm && (mode === 'structured-data' || mode === 'search-preview') && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Validated Schema.org JSON-LD Configuration</h3>
                <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">Sanitized & Whitelisted</span>
              </div>

              {mode === 'structured-data' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Primary Schema Entity Type</label>
                    <select
                      value={pageForm.structured_data_type || 'WebPage'}
                      onChange={(e) => setPageForm({ ...pageForm, structured_data_type: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    >
                      <option value="EducationalOrganization">EducationalOrganization</option>
                      <option value="WebPage">WebPage</option>
                      <option value="Course">Course (Academic Streams)</option>
                      <option value="Article">Article (News Dispatch)</option>
                      <option value="Event">Event (Campus Event)</option>
                      <option value="ImageObject">ImageObject (Gallery)</option>
                    </select>
                  </div>
                  {(pageForm.structured_data_type === 'Article' || pageForm.structured_data_type === 'Event') && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Headline / Event Label</label>
                        <input
                          type="text"
                          value={cfg.headline || ''}
                          onChange={(e) =>
                            setPageForm({
                              ...pageForm,
                              structured_data_config: { ...cfg, headline: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Publish / Start Date (ISO)</label>
                        <input
                          type="date"
                          value={(cfg.startDate || cfg.datePublished || '').slice(0, 10)}
                          onChange={(e) =>
                            setPageForm({
                              ...pageForm,
                              structured_data_config: {
                                ...cfg,
                                datePublished: e.target.value,
                                startDate: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveChanges}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Schema Markup
                  </button>
                </div>
              )}

              <div>
                <p className="text-[11px] font-bold text-slate-600 mb-1.5">Rendered JSON-LD Output on Live Public Route</p>
                <pre className="rounded-lg bg-slate-950 text-sky-300 p-3.5 text-[11px] font-mono overflow-auto max-h-64">
                  {JSON.stringify(livePreview?.jsonLd || [], null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        sectionKey="seo_social"
        fieldKey="social_image_url"
        title="Pick Social Share Image"
        onSelectMedia={(picked) => {
          setPageForm((prev) => ({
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

export default SeoPreviewAndSocialStudioPage;
