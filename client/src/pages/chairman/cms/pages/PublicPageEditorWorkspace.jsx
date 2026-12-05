import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Plus,
  Rocket,
  Save,
  Trash2,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import MediaPickerModal from '../../../../components/media/MediaPickerModal';

const SECTION_TYPES = [
  { type: 'hero_banner', label: 'Hero Banner' },
  { type: 'rich_text_split', label: 'Text + Cropped Image Split' },
  { type: 'text_block', label: 'Rich Text Section' },
  { type: 'feature_cards', label: 'Feature Cards Grid' },
  { type: 'bullet_list', label: 'Structured Bullet List' },
  { type: 'vision_mission_sync', label: 'Vision & Mission (Synced)' },
  { type: 'stats_strip', label: 'Institutional Statistics Strip' },
  { type: 'leadership_showcase', label: 'Chairman & Principal Spotlight' },
  { type: 'leadership_directory', label: 'Leadership Directory Cards' },
  { type: 'facilities_showcase', label: 'Facilities Showcase' },
  { type: 'branches_showcase', label: 'Live Branches Showcase' },
  { type: 'gallery_strip', label: 'Campus Gallery Strip' },
  { type: 'achievements_feed', label: 'Achievements Showcase' },
  { type: 'events_feed', label: 'Upcoming Events Feed' },
  { type: 'faq_list', label: 'FAQ Accordion Block' },
  { type: 'cta_banner', label: 'Admissions / Action CTA Banner' },
];

export const PublicPageEditorWorkspace = ({ mode = 'editor' }) => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [pages, setPages] = useState([]);
  const [selectedId, setSelectedId] = useState(id || '');
  const [page, setPage] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [mediaTarget, setMediaTarget] = useState(null); // { scope: 'header' | 'section', index?: number }

  const loadListAndPage = useCallback(async () => {
    setLoading(true);
    try {
      const listRes = await apiClient.get('/cms/pages');
      const list = Array.isArray(listRes?.data) ? listRes.data : [];
      setPages(list);
      const targetId = id || selectedId || list[0]?.id || '';
      setSelectedId(targetId);
      if (targetId) {
        const detRes = await apiClient.get(`/cms/pages/${targetId}`);
        const d = detRes?.data;
        if (d) {
          setPage(d);
          setForm({
            title: d.title || '',
            slug: d.slug || '',
            summary: d.summary || '',
            content_html: d.content_html || '',
            effective_date: d.effective_date ? String(d.effective_date).slice(0, 10) : '',
            sections_json: Array.isArray(d.sections_json) ? d.sections_json : [],
            page_configuration: d.page_configuration && typeof d.page_configuration === 'object' ? d.page_configuration : {},
            version_number: d.version_number,
          });
        }
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load page editor' });
    } finally {
      setLoading(false);
    }
  }, [id, selectedId]);

  useEffect(() => {
    loadListAndPage();
  }, [loadListAndPage]);

  const handleSave = async (publishNow = false) => {
    if (!selectedId || !form) return;
    setSaving(true);
    try {
      const res = await apiClient.patch(`/cms/pages/${selectedId}`, {
        title: form.title,
        slug: form.slug,
        summary: form.summary,
        content_html: form.content_html,
        effective_date: form.effective_date || null,
        sections_json: form.sections_json,
        page_configuration: form.page_configuration,
        expected_version: form.version_number,
        save_as_draft: !publishNow,
        publish_now: publishNow,
        change_note: publishNow ? 'Saved and published from Page Editor' : 'Saved draft from Page Editor',
      });
      setNotice({
        type: 'success',
        message: publishNow ? 'Page published live to public website.' : 'Draft changes saved cleanly without altering live public page.',
      });
      if (res?.data) {
        setPage((p) => ({ ...p, ...res.data }));
        setForm((f) => ({ ...f, version_number: res.data.version_number }));
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const addSection = (type = 'text_block') => {
    const newSec = {
      id: `sec-${Date.now().toString(36)}`,
      type,
      title: `New ${SECTION_TYPES.find((t) => t.type === type)?.label || 'Section'}`,
      subtitle: '',
      body: 'Edit content directly in this section editor.',
      visible: true,
      display_order: (form.sections_json?.length || 0) + 1,
      items: type === 'feature_cards' ? [{ title: 'Card Title', description: 'Card description' }] : type === 'bullet_list' ? ['List item 1'] : undefined,
    };
    setForm((f) => ({ ...f, sections_json: [...(f.sections_json || []), newSec] }));
  };

  const updateSection = (idx, patch) => {
    setForm((f) => ({
      ...f,
      sections_json: f.sections_json.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const moveSection = (idx, dir) => {
    const arr = [...(form.sections_json || [])];
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= arr.length) return;
    [arr[idx], arr[swapIdx]] = [arr[swapIdx], arr[idx]];
    setForm((f) => ({ ...f, sections_json: arr.map((s, i) => ({ ...s, display_order: i + 1 })) }));
  };

  const duplicateSection = (idx) => {
    const target = form.sections_json[idx];
    if (!target) return;
    const copy = { ...JSON.parse(JSON.stringify(target)), id: `sec-${Date.now().toString(36)}`, title: `${target.title} (Copy)` };
    const next = [...form.sections_json];
    next.splice(idx + 1, 0, copy);
    setForm((f) => ({ ...f, sections_json: next }));
  };

  const deleteSection = (idx) => {
    setForm((f) => ({ ...f, sections_json: f.sections_json.filter((_, i) => i !== idx) }));
  };

  return (
    <div className="space-y-5">
      <ChairmanHeader
        eyebrow="Website Management • Public Pages Studio"
        title={
          mode === 'sections'
            ? 'Page Sections Manager'
            : mode === 'layout'
            ? 'Page Layout Manager'
            : mode === 'appearance'
            ? 'Page Appearance & Styling'
            : 'Universal Page Content Editor'
        }
        subtitle="Changes saved as Draft remain isolated until explicitly Published Live."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedId}
              onChange={(e) => {
                const next = e.target.value;
                setSelectedId(next);
                navigate(`/admin/website/public-pages/${mode}/${next}`);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white font-semibold"
            >
              {pages.map((p) => (
                <option key={p.id} value={p.id}>{p.title} (/{p.slug})</option>
              ))}
            </select>
            <Link
              to={`/admin/website/public-pages/preview/${selectedId}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              <Eye className="w-3.5 h-3.5" /> Responsive Preview
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" /> Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60"
            >
              <Rocket className="w-3.5 h-3.5" /> Publish Live
            </button>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {loading || !form ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border">Loading workspace...</div>
      ) : (
        <div className="space-y-5 text-xs">
          {page?.has_unpublished_draft && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
              Note: This page has unpublished draft changes (Draft v{form.version_number} vs Published v{page.published_version}). Visitors continue seeing v{page.published_version} until you click <strong>Publish Live</strong>.
            </div>
          )}

          {mode === 'editor' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Page Main Title</label>
                  <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Public URL Slug</label>
                  <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono" />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Page Header Subtitle / Summary</label>
                <textarea rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <div className="font-bold text-slate-800">Page Header / Hero Photograph</div>
                  <div className="text-[11px] text-slate-500 truncate max-w-md">{form.page_configuration.heroImageUrl || 'No header photograph set'}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setMediaTarget({ scope: 'header' })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 font-semibold text-slate-700"
                >
                  <ImageIcon className="w-3.5 h-3.5" /> Select / Crop Image
                </button>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Rich Editorial Content HTML (Sanitized on Save)</label>
                <textarea rows={7} value={form.content_html} onChange={(e) => setForm({ ...form, content_html: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono" />
              </div>

              {page?.page_type === 'legal' && (
                <div className="space-y-1 max-w-xs">
                  <label className="font-semibold text-slate-700">Effective Date (Legal Notice)</label>
                  <input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
              )}
            </div>
          )}

          {mode === 'sections' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <span className="font-bold text-slate-800">Sections ({form.sections_json.length})</span>
                <div className="flex flex-wrap gap-1.5">
                  {SECTION_TYPES.slice(0, 6).map((t) => (
                    <button key={t.type} type="button" onClick={() => addSection(t.type)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100">
                      <Plus className="w-3 h-3" /> {t.label}
                    </button>
                  ))}
                  <select
                    onChange={(e) => {
                      if (e.target.value) addSection(e.target.value);
                      e.target.value = '';
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                    defaultValue=""
                  >
                    <option value="">+ More Section Types...</option>
                    {SECTION_TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
                  </select>
                </div>
              </div>

              {form.sections_json.map((sec, idx) => (
                <div key={sec.id || idx} className={`bg-white rounded-2xl border p-5 space-y-3 ${sec.visible === false ? 'border-slate-200 opacity-65' : 'border-slate-200'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-bold">{sec.type}</span>
                      <strong className="text-slate-900">{sec.title || 'Untitled Section'}</strong>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => moveSection(idx, -1)} className="p-1.5 rounded border hover:bg-slate-50" title="Move Up"><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => moveSection(idx, 1)} className="p-1.5 rounded border hover:bg-slate-50" title="Move Down"><ArrowDown className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => duplicateSection(idx)} className="p-1.5 rounded border hover:bg-slate-50" title="Duplicate"><Copy className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => updateSection(idx, { visible: sec.visible === false })} className="p-1.5 rounded border hover:bg-slate-50" title="Toggle Visibility">
                        {sec.visible === false ? <EyeOff className="w-3.5 h-3.5 text-amber-600" /> : <Eye className="w-3.5 h-3.5 text-emerald-600" />}
                      </button>
                      <button type="button" onClick={() => deleteSection(idx)} className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50" title="Remove"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input placeholder="Section Heading" value={sec.title || ''} onChange={(e) => updateSection(idx, { title: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
                    <input placeholder="Subtitle / Badge" value={sec.subtitle || ''} onChange={(e) => updateSection(idx, { subtitle: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
                    <input placeholder="Button Text (optional)" value={sec.buttonText || ''} onChange={(e) => updateSection(idx, { buttonText: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
                    <input placeholder="Button Link URL (e.g. /admissions)" value={sec.buttonUrl || ''} onChange={(e) => updateSection(idx, { buttonUrl: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
                  </div>

                  <textarea rows={2} placeholder="Paragraph / Section Description" value={sec.body || ''} onChange={(e) => updateSection(idx, { body: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMediaTarget({ scope: 'section', index: idx })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-semibold text-slate-700"
                      >
                        <ImageIcon className="w-3.5 h-3.5" /> {sec.imageUrl ? 'Replace / Crop Photo' : 'Attach / Crop Photo'}
                      </button>
                      {sec.imageUrl && (
                        <button type="button" onClick={() => updateSection(idx, { imageUrl: '', media: null })} className="text-rose-600 underline">
                          Remove Photo
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-slate-500">Section BG:</label>
                      <input type="color" value={sec.style?.background || '#FFFFFF'} onChange={(e) => updateSection(idx, { style: { ...(sec.style || {}), background: e.target.value } })} className="h-7 w-10 border rounded" />
                      <label className="text-[11px] text-slate-500">Text:</label>
                      <input type="color" value={sec.style?.textColor || '#0F172A'} onChange={(e) => updateSection(idx, { style: { ...(sec.style || {}), textColor: e.target.value } })} className="h-7 w-10 border rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {mode === 'layout' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 max-w-2xl">
              <h3 className="text-sm font-bold text-slate-900">Container &amp; Header Layout</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Content Width</label>
                  <select
                    value={form.page_configuration.contentWidth || 'standard'}
                    onChange={(e) => setForm({ ...form, page_configuration: { ...form.page_configuration, contentWidth: e.target.value } })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="narrow">Narrow Editorial (900px)</option>
                    <option value="standard">Standard Balanced (1152px)</option>
                    <option value="full">Wide Full Container (1440px)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Header Text Alignment</label>
                  <select
                    value={form.page_configuration.headerAlignment || 'left'}
                    onChange={(e) => setForm({ ...form, page_configuration: { ...form.page_configuration, headerAlignment: e.target.value } })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="left">Left Aligned</option>
                    <option value="center">Centered Hero</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 sm:col-span-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.page_configuration.showAdmissionBanner !== false}
                    onChange={(e) => setForm({ ...form, page_configuration: { ...form.page_configuration, showAdmissionBanner: e.target.checked } })}
                  />
                  <span>Show Admissions CTA footer strip at bottom of page</span>
                </label>
              </div>
            </div>
          )}

          {mode === 'appearance' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 max-w-2xl">
              <h3 className="text-sm font-bold text-slate-900">Page Typography, Colors &amp; Card Styles</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Page Background</label>
                  <input type="color" value={form.page_configuration.pageBackground || '#F8FAFC'} onChange={(e) => setForm({ ...form, page_configuration: { ...form.page_configuration, pageBackground: e.target.value } })} className="h-9 w-full rounded border" />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Body Text Color</label>
                  <input type="color" value={form.page_configuration.textColor || '#0F172A'} onChange={(e) => setForm({ ...form, page_configuration: { ...form.page_configuration, textColor: e.target.value } })} className="h-9 w-full rounded border" />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Header Background</label>
                  <input type="color" value={form.page_configuration.headerBackground || '#FFFFFF'} onChange={(e) => setForm({ ...form, page_configuration: { ...form.page_configuration, headerBackground: e.target.value } })} className="h-9 w-full rounded border" />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Header Text Color</label>
                  <input type="color" value={form.page_configuration.headerTextColor || '#0F172A'} onChange={(e) => setForm({ ...form, page_configuration: { ...form.page_configuration, headerTextColor: e.target.value } })} className="h-9 w-full rounded border" />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Font Family Override</label>
                  <select
                    value={form.page_configuration.fontFamily || ''}
                    onChange={(e) => setForm({ ...form, page_configuration: { ...form.page_configuration, fontFamily: e.target.value } })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">Inherit Global Theme Font</option>
                    <option value="Inter, sans-serif">Inter (Modern Sans)</option>
                    <option value="'Plus Jakarta Sans', sans-serif">Plus Jakarta Sans</option>
                    <option value="Georgia, serif">Georgia (Classic Academic Serif)</option>
                    <option value="Merriweather, serif">Merriweather</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Card Corner Radius</label>
                  <select
                    value={form.page_configuration.cardRadius || '14px'}
                    onChange={(e) => setForm({ ...form, page_configuration: { ...form.page_configuration, cardRadius: e.target.value } })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="6px">Crisp Minimal (6px)</option>
                    <option value="14px">Modern Rounded (14px)</option>
                    <option value="22px">Soft Pill Cards (22px)</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {mediaTarget && (
        <MediaPickerModal
          open
          sectionKey={form?.slug || 'page'}
          fieldKey={mediaTarget.scope === 'header' ? 'heroImageUrl' : `section_${mediaTarget.index}`}
          onClose={() => setMediaTarget(null)}
          onSelectMedia={(payload) => {
            if (mediaTarget.scope === 'header') {
              setForm((f) => ({
                ...f,
                page_configuration: {
                  ...f.page_configuration,
                  previousHeroImageUrl: f.page_configuration.heroImageUrl || null,
                  heroImageUrl: payload.imageUrl,
                  heroImageMedia: payload.mediaMeta,
                },
              }));
            } else if (mediaTarget.scope === 'section') {
              const sec = form.sections_json[mediaTarget.index];
              updateSection(mediaTarget.index, {
                previousImageUrl: sec?.imageUrl || null,
                imageUrl: payload.imageUrl,
                media: payload.mediaMeta,
                imageAlt: payload.altText || sec?.title || '',
              });
            }
            setMediaTarget(null);
          }}
        />
      )}
    </div>
  );
};

export default PublicPageEditorWorkspace;
