import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  Image as ImageIcon,
  Monitor,
  Navigation,
  RotateCcw,
  Save,
  Shield,
  Smartphone,
  Tablet,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { usePublicCms } from '../../../../context/PublicCmsContext';
import { PublicPageRenderer } from '../../../public/PublicCmsSitePages';
import MediaPickerModal from '../../../../components/media/MediaPickerModal';
import ResponsiveCmsImage from '../../../../components/media/ResponsiveCmsImage';

export const PublicPageMediaNavPreviewPage = ({ mode = 'preview' }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { bootstrap } = usePublicCms();

  const [pages, setPages] = useState([]);
  const [selectedId, setSelectedId] = useState(id || '');
  const [detail, setDetail] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [viewport, setViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [previewVersion, setPreviewVersion] = useState('draft'); // 'draft' | 'published'
  const [settingsForm, setSettingsForm] = useState({});
  const [visStatus, setVisStatus] = useState('PUBLISHED');
  const [visMode, setVisMode] = useState('public');
  const [scheduledFor, setScheduledFor] = useState('');
  const [mediaPickTarget, setMediaPickTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const listRes = await apiClient.get('/cms/pages');
      const list = Array.isArray(listRes?.data) ? listRes.data : [];
      setPages(list);
      const targetId = id || selectedId || list[0]?.id || '';
      setSelectedId(targetId);
      if (targetId) {
        const [detRes, prevRes] = await Promise.all([
          apiClient.get(`/cms/pages/${targetId}`),
          mode === 'preview' ? apiClient.get(`/cms/pages/${targetId}/preview`) : Promise.resolve(null),
        ]);
        const d = detRes?.data;
        setDetail(d);
        if (d) {
          setVisStatus(d.status || 'DRAFT');
          setVisMode(d.page_visibility || 'public');
          setScheduledFor(d.scheduled_for ? String(d.scheduled_for).slice(0, 16) : '');
          setSettingsForm({
            slug: d.slug || '',
            parent_page_id: d.parent_page_id || '',
            template_key: d.template_key || 'general_information',
            display_order: d.display_order || 0,
            seo_title: d.seo_title || '',
            seo_description: d.seo_description || '',
            seo_keywords: d.seo_keywords || '',
            og_image_url: d.og_image_url || '',
            no_index: Boolean(d.no_index),
            show_in_menu: Boolean(d.show_in_menu),
          });
        }
        if (prevRes?.data) setPreviewData(prevRes.data);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load workspace' });
    } finally {
      setLoading(false);
    }
  }, [id, selectedId, mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRestoreRevision = async (revId) => {
    try {
      await apiClient.post(`/cms/pages/${selectedId}/revisions/${revId}/restore`);
      setNotice({ type: 'success', message: 'Revision restored cleanly.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Revision restore failed' });
    }
  };

  const handleSaveVisibility = async () => {
    try {
      await apiClient.patch(`/cms/pages/${selectedId}`, { page_visibility: visMode, expected_version: detail?.version_number });
      await apiClient.patch(`/cms/pages/${selectedId}/status`, {
        status: visStatus,
        scheduled_for: visStatus === 'SCHEDULED' && scheduledFor ? new Date(scheduledFor).toISOString() : null,
      });
      setNotice({ type: 'success', message: `Page publication status set to ${visStatus} (${visMode}).` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Status update failed' });
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.patch(`/cms/pages/${selectedId}`, {
        ...settingsForm,
        parent_page_id: settingsForm.parent_page_id || null,
        expected_version: detail?.version_number,
        save_as_draft: false,
        publish_now: detail?.status === 'PUBLISHED',
      });
      setNotice({ type: 'success', message: 'Page settings & SEO metadata saved cleanly.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Failed to update settings' });
    }
  };

  const handleAddToNav = async () => {
    try {
      await apiClient.post('/cms/navigation', {
        menu_location: 'header',
        label: detail.title,
        url: detail.slug === 'about' || detail.slug === 'academics' ? `/${detail.slug}` : `/pages/${detail.slug}`,
        page_slug: detail.slug,
        destination_type: 'internal',
        is_visible: true,
      });
      setNotice({ type: 'success', message: `Added "${detail.title}" to top public navigation bar.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to add nav link' });
    }
  };

  const activePreviewPage =
    previewVersion === 'published' && previewData?.published ? previewData.published : previewData?.draft || detail;

  const viewportWidth = viewport === 'mobile' ? '375px' : viewport === 'tablet' ? '768px' : '100%';

  return (
    <div className="space-y-5">
      <ChairmanHeader
        eyebrow="Website Management • Public Pages"
        title={
          mode === 'media'
            ? 'Page Media & Cropping'
            : mode === 'navigation'
            ? 'Page Navigation Placement'
            : mode === 'revisions'
            ? 'Page Revision History'
            : mode === 'visibility'
            ? 'Page Access & Publication Status'
            : mode === 'settings'
            ? 'Page URL, SEO & Template Settings'
            : 'Responsive Draft & Live Preview'
        }
        subtitle={detail ? `${detail.title} (/${detail.slug})` : 'Select a public website page'}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                navigate(`/admin/website/public-pages/${mode}/${e.target.value}`);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white font-semibold"
            >
              {pages.map((p) => (
                <option key={p.id} value={p.id}>{p.title} (/{p.slug})</option>
              ))}
            </select>
            <Link to={`/admin/website/public-pages/editor/${selectedId}`} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700">
              Open Editor
            </Link>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {loading || !detail ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border">Loading...</div>
      ) : (
        <div className="space-y-5 text-xs">
          {mode === 'preview' && activePreviewPage && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'desktop', icon: Monitor, label: 'Desktop' },
                    { id: 'tablet', icon: Tablet, label: 'Tablet (768px)' },
                    { id: 'mobile', icon: Smartphone, label: 'Mobile (375px)' },
                  ].map((v) => {
                    const Icon = v.icon;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setViewport(v.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
                          viewport === v.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" /> {v.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewVersion('draft')}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${previewVersion === 'draft' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                  >
                    Draft View
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewVersion('published')}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${previewVersion === 'published' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                  >
                    Live Published View
                  </button>
                </div>
              </div>

              <div className="bg-slate-200/70 p-4 rounded-2xl border border-slate-300 overflow-x-auto flex justify-center">
                <div style={{ width: viewportWidth, transition: 'width 0.2s ease' }} className="bg-white rounded-xl border border-slate-300 shadow-lg overflow-hidden">
                  <PublicPageRenderer page={activePreviewPage} bootstrap={bootstrap} branches={bootstrap?.branches || []} faqs={bootstrap?.faqs || []} />
                </div>
              </div>
            </div>
          )}

          {mode === 'media' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Page Photographs &amp; Crop Placements</h3>
              <div className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {detail.page_configuration?.heroImageUrl ? (
                    <ResponsiveCmsImage src={detail.page_configuration.heroImageUrl} media={detail.page_configuration.heroImageMedia} alt="Header" className="w-24 h-16 rounded-lg object-cover border" />
                  ) : (
                    <div className="w-24 h-16 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400"><ImageIcon className="w-5 h-5" /></div>
                  )}
                  <div>
                    <div className="font-bold text-slate-900">Page Header Image</div>
                    <div className="text-[11px] text-slate-500">Top banner image shown across Desktop, Tablet &amp; Mobile.</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setMediaPickTarget({ scope: 'header' })} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">
                    Upload / Crop / Replace
                  </button>
                  {detail.page_configuration?.previousHeroImageUrl && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.patch(`/cms/pages/${selectedId}`, {
                          page_configuration: { ...detail.page_configuration, heroImageUrl: detail.page_configuration.previousHeroImageUrl },
                          expected_version: detail.version_number,
                        });
                        await loadData();
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold"
                    >
                      Restore Previous
                    </button>
                  )}
                </div>
              </div>

              {(detail.sections_json || []).map((sec, idx) => (
                <div key={sec.id || idx} className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {sec.imageUrl ? (
                      <ResponsiveCmsImage src={sec.imageUrl} media={sec.media} alt={sec.title} className="w-24 h-16 rounded-lg object-cover border" />
                    ) : (
                      <div className="w-24 h-16 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400"><ImageIcon className="w-5 h-5" /></div>
                    )}
                    <div>
                      <div className="font-bold text-slate-900">{sec.title || `Section ${idx + 1}`}</div>
                      <div className="text-[11px] text-slate-500">{sec.type}</div>
                    </div>
                  </div>
                  <button type="button" onClick={() => setMediaPickTarget({ scope: 'section', index: idx })} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700">
                    Select / Crop Image
                  </button>
                </div>
              ))}
            </div>
          )}

          {mode === 'revisions' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Version History ({detail.revisions?.length || 0})</h3>
              {(detail.revisions || []).map((r) => (
                <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900">v{r.version_number} — {r.title} ({r.status_snapshot})</div>
                    <div className="text-[11px] text-slate-500">{r.change_note} • {r.created_by_name} • {new Date(r.created_at).toLocaleString()}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRestoreRevision(r.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore This Version
                  </button>
                </div>
              ))}
            </div>
          )}

          {mode === 'visibility' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 max-w-xl">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Shield className="w-4 h-4 text-blue-600" /> Access, Visibility &amp; Scheduling</h3>
              <div className="space-y-2">
                <label className="font-semibold text-slate-700 block">Publication Status</label>
                <select value={visStatus} onChange={(e) => setVisStatus(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="DRAFT">Draft</option>
                  <option value="SUBMITTED">Submitted for Review</option>
                  <option value="APPROVED">Approved</option>
                  <option value="PUBLISHED">Published Live</option>
                  <option value="SCHEDULED">Scheduled Future Publish</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
              {visStatus === 'SCHEDULED' && (
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 block">Publish At Timestamp</label>
                  <input type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
              )}
              <div className="space-y-2">
                <label className="font-semibold text-slate-700 block">Public Visibility Mode</label>
                <select value={visMode} onChange={(e) => setVisMode(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="public">Public (Visible in Sitemap &amp; Direct URL)</option>
                  <option value="unlisted">Unlisted (Accessible by direct link only)</option>
                  <option value="hidden">Hidden (Restricted from public access)</option>
                </select>
              </div>
              <button type="button" onClick={handleSaveVisibility} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                Apply Publication &amp; Access Rules
              </button>
            </div>
          )}

          {mode === 'navigation' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 max-w-2xl">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Navigation className="w-4 h-4 text-blue-600" /> Navigation Bar &amp; Menu Placements</h3>
              {(detail.navigationPlacements || []).length === 0 ? (
                <p className="text-slate-600">This page is not directly listed in top navigation yet.</p>
              ) : (
                <ul className="space-y-2">
                  {detail.navigationPlacements.map((n) => (
                    <li key={n.id} className="p-3 rounded-lg bg-slate-50 border flex items-center justify-between">
                      <span><strong>{n.label}</strong> ({n.menu_location}) → <code>{n.url}</code></span>
                      <span className="text-emerald-700 font-semibold">{n.is_visible ? 'Visible' : 'Hidden'}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={handleAddToNav} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                  + Add Link to Public Header Menu
                </button>
                <Link to="/admin/website/navigation" className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700">
                  Open Full Navigation &amp; Dropdown Manager →
                </Link>
              </div>
            </div>
          )}

          {mode === 'settings' && (
            <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 max-w-2xl">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Globe className="w-4 h-4 text-blue-600" /> Slug, Parent Page &amp; SEO Metadata</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">URL Slug</label>
                  <input value={settingsForm.slug || ''} onChange={(e) => setSettingsForm({ ...settingsForm, slug: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono" />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Parent Page</label>
                  <select value={settingsForm.parent_page_id || ''} onChange={(e) => setSettingsForm({ ...settingsForm, parent_page_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                    <option value="">None (Root Level)</option>
                    {pages.filter((p) => p.id !== selectedId).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-semibold text-slate-700">SEO Title</label>
                  <input value={settingsForm.seo_title || ''} onChange={(e) => setSettingsForm({ ...settingsForm, seo_title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-semibold text-slate-700">Meta Description</label>
                  <textarea rows={2} value={settingsForm.seo_description || ''} onChange={(e) => setSettingsForm({ ...settingsForm, seo_description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={Boolean(settingsForm.no_index)} onChange={(e) => setSettingsForm({ ...settingsForm, no_index: e.target.checked })} />
                  <span>Exclude from Search Engines (noindex)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={Boolean(settingsForm.show_in_menu)} onChange={(e) => setSettingsForm({ ...settingsForm, show_in_menu: e.target.checked })} />
                  <span>Show in Footer Custom Pages list</span>
                </label>
              </div>
              <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-blue-600 text-white font-semibold">
                <Save className="w-3.5 h-3.5" /> Save Page Settings
              </button>
            </form>
          )}
        </div>
      )}

      {mediaPickTarget && detail && (
        <MediaPickerModal
          open
          sectionKey={detail.slug}
          fieldKey={mediaPickTarget.scope === 'header' ? 'heroImageUrl' : `section_${mediaPickTarget.index}`}
          onClose={() => setMediaPickTarget(null)}
          onSelectMedia={async (payload) => {
            if (mediaPickTarget.scope === 'header') {
              await apiClient.patch(`/cms/pages/${selectedId}`, {
                page_configuration: {
                  ...(detail.page_configuration || {}),
                  previousHeroImageUrl: detail.page_configuration?.heroImageUrl || null,
                  heroImageUrl: payload.imageUrl,
                  heroImageMedia: payload.mediaMeta,
                },
                expected_version: detail.version_number,
                save_as_draft: true,
              });
            } else {
              const nextSecs = (detail.sections_json || []).map((s, i) =>
                i === mediaPickTarget.index
                  ? { ...s, previousImageUrl: s.imageUrl || null, imageUrl: payload.imageUrl, media: payload.mediaMeta, imageAlt: payload.altText || s.title }
                  : s
              );
              await apiClient.patch(`/cms/pages/${selectedId}`, {
                sections_json: nextSecs,
                expected_version: detail.version_number,
                save_as_draft: true,
              });
            }
            setMediaPickTarget(null);
            setNotice({ type: 'success', message: 'Image selection & crop saved to page draft.' });
            await loadData();
          }}
        />
      )}
    </div>
  );
};

export default PublicPageMediaNavPreviewPage;
