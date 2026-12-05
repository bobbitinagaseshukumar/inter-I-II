import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Layers,
  Megaphone,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { useSettings } from '../../../context/SettingsContext';
import { ChairmanHeader, ToastBanner, FilePickerButton } from '../ChairmanShared';

const LAYOUT_OPTIONS = ['split', 'grid', 'banner', 'ticker', 'list', 'carousel'];

const DEFAULT_HERO_HIGHLIGHTS = [
  '99.4% Board Pass Rate',
  '100% Practical Labs',
  '1:20 Faculty Mentorship',
];

export const HomepageCmsStudio = () => {
  const { refreshSettings } = useSettings();
  const [activeTab, setActiveTab] = useState('sections'); // 'sections' | 'content' | 'banners' | 'preview'
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [sections, setSections] = useState([]);
  const [editingKey, setEditingKey] = useState('');
  const [sectionDraft, setSectionDraft] = useState(null);

  const [banners, setBanners] = useState([]);
  const [bannerDraft, setBannerDraft] = useState({
    title: '',
    subtitle: '',
    badge_text: 'Admissions Open',
    image_url: '',
    cta_text: 'Apply Online Now',
    cta_url: '/admissions/apply',
    secondary_cta_text: '',
    secondary_cta_url: '',
    placement: 'hero',
    status: 'published',
    is_active: true,
    display_order: 1,
  });

  const [settingsForm, setSettingsForm] = useState({
    college_name: '',
    short_name: '',
    tagline: '',
    estd_year: '1998',
    accreditation_text: '',
    email: '',
    phone: '',
    admission_phone: '',
    admission_email: '',
    office_hours: '',
    address: '',
    campus_map_embed_url: '',
    hero_title: '',
    hero_subtitle: '',
    hero_cta_text: '',
    hero_image_url: '',
    hero_video_url: '',
    about_text: '',
    vision_text: '',
    mission_text: '',
    chairman_name: '',
    chairman_message: '',
    chairman_photo_url: '',
    principal_name: '',
    principal_message: '',
    principal_photo_url: '',
    admissions_open: true,
    admission_deadline: '',
    show_toppers_on_homepage: true,
    quick_stats: [],
    facilities_showcase: [],
    admissions_banner_config: {
      enabled: true,
      badge: 'Admissions Open 2026–27',
      headline: '',
      subtext: '',
      ctaLabel: 'Apply Online Now',
      ctaUrl: '/admissions/apply',
      secondaryLabel: 'Schedule Campus Visit',
      secondaryUrl: '#contact',
    },
  });

  const [previewMode, setPreviewMode] = useState('desktop');
  const [previewVersion, setPreviewVersion] = useState(1);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [secRes, setRes, banRes] = await Promise.allSettled([
        apiClient.get('/cms/homepage-sections'),
        apiClient.get('/cms/settings'),
        apiClient.get('/cms/banners'),
      ]);
      if (secRes.status === 'fulfilled' && Array.isArray(secRes.value?.data)) {
        setSections(secRes.value.data);
      }
      if (banRes.status === 'fulfilled' && Array.isArray(banRes.value?.data)) {
        setBanners(banRes.value.data);
      }
      if (setRes.status === 'fulfilled' && setRes.value?.data) {
        const d = setRes.value.data;
        setSettingsForm({
          college_name: d.college_name || '',
          short_name: d.short_name || '',
          tagline: d.tagline || '',
          estd_year: d.estd_year || '1998',
          accreditation_text: d.accreditation_text || '',
          email: d.email || '',
          phone: d.phone || '',
          admission_phone: d.admission_phone || '',
          admission_email: d.admission_email || '',
          office_hours: d.office_hours || '',
          address: d.address || '',
          campus_map_embed_url: d.campus_map_embed_url || '',
          hero_title: d.hero_title || '',
          hero_subtitle: d.hero_subtitle || '',
          hero_cta_text: d.hero_cta_text || '',
          hero_image_url: d.hero_image_url || '',
          hero_video_url: d.hero_video_url || '',
          about_text: d.about_text || '',
          vision_text: d.vision_text || '',
          mission_text: d.mission_text || '',
          chairman_name: d.chairman_name || '',
          chairman_message: d.chairman_message || '',
          chairman_photo_url: d.chairman_photo_url || '',
          principal_name: d.principal_name || '',
          principal_message: d.principal_message || '',
          principal_photo_url: d.principal_photo_url || '',
          admissions_open: d.admissions_open !== false,
          admission_deadline: d.admission_deadline || '',
          show_toppers_on_homepage: d.show_toppers_on_homepage !== false,
          quick_stats: Array.isArray(d.quick_stats) ? d.quick_stats : [],
          facilities_showcase: Array.isArray(d.facilities_showcase) ? d.facilities_showcase : [],
          admissions_banner_config: {
            enabled: d.admissions_banner_config?.enabled !== false,
            badge: d.admissions_banner_config?.badge || 'Admissions Open 2026–27',
            headline: d.admissions_banner_config?.headline || '',
            subtext: d.admissions_banner_config?.subtext || '',
            ctaLabel: d.admissions_banner_config?.ctaLabel || 'Apply Online Now',
            ctaUrl: d.admissions_banner_config?.ctaUrl || '/admissions/apply',
            secondaryLabel: d.admissions_banner_config?.secondaryLabel || 'Schedule Campus Visit',
            secondaryUrl: d.admissions_banner_config?.secondaryUrl || '#contact',
          },
        });
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load Homepage CMS Studio' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const bumpLiveSync = async () => {
    setPreviewVersion((v) => v + 1);
    await refreshSettings?.();
  };

  const handleToggleSection = async (sec) => {
    try {
      await apiClient.patch(`/cms/homepage-sections/${sec.section_key}`, {
        is_visible: !sec.is_visible,
      });
      setNotice({
        type: 'success',
        message: `"${sec.display_name}" is now ${!sec.is_visible ? 'visible' : 'hidden'} on the homepage.`,
      });
      await loadAll();
      await bumpLiveSync();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to toggle section visibility' });
    }
  };

  const handleMoveSection = async (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    const ordered = sections.map((s) => s.section_key);
    const [moved] = ordered.splice(index, 1);
    ordered.splice(targetIdx, 0, moved);
    try {
      const res = await apiClient.patch('/cms/homepage-sections/reorder', { ordered_keys: ordered });
      if (Array.isArray(res?.data)) setSections(res.data);
      else await loadAll();
      setNotice({ type: 'success', message: 'Homepage section order updated live.' });
      await bumpLiveSync();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to reorder sections' });
    }
  };

  const openSectionEditor = (sec) => {
    if (editingKey === sec.section_key) {
      setEditingKey('');
      setSectionDraft(null);
      return;
    }
    setEditingKey(sec.section_key);
    setSectionDraft({
      section_key: sec.section_key,
      display_name: sec.display_name || '',
      heading: sec.heading || '',
      subheading: sec.subheading || '',
      max_items: sec.max_items || 4,
      layout_style: sec.layout_style || 'grid',
      section_config: { ...(sec.section_config || {}) },
    });
  };

  const handleSaveSection = async (e) => {
    e.preventDefault();
    if (!sectionDraft) return;
    setSaving(true);
    try {
      await apiClient.patch(`/cms/homepage-sections/${sectionDraft.section_key}`, {
        display_name: sectionDraft.display_name,
        heading: sectionDraft.heading,
        subheading: sectionDraft.subheading,
        max_items: Number(sectionDraft.max_items) || 4,
        layout_style: sectionDraft.layout_style,
        section_config: sectionDraft.section_config || {},
      });
      setNotice({ type: 'success', message: `Saved "${sectionDraft.display_name}" settings live.` });
      setEditingKey('');
      setSectionDraft(null);
      await loadAll();
      await bumpLiveSync();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to save section' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGlobalContent = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.patch('/cms/settings', settingsForm);
      setNotice({ type: 'success', message: 'Global homepage content, leadership notes, stats & facilities published live.' });
      await loadAll();
      await bumpLiveSync();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to save homepage content' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBanner = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.post('/cms/banners', bannerDraft);
      setNotice({ type: 'success', message: 'Published banner to live homepage.' });
      setBannerDraft({
        title: '',
        subtitle: '',
        badge_text: 'Notice',
        image_url: '',
        cta_text: 'Learn More',
        cta_url: '/admissions',
        secondary_cta_text: '',
        secondary_cta_url: '',
        placement: 'hero',
        status: 'published',
        is_active: true,
        display_order: banners.length + 1,
      });
      await loadAll();
      await bumpLiveSync();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Failed to publish banner' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBanner = async (b) => {
    try {
      await apiClient.patch(`/cms/banners/${b.id}`, { is_active: !b.is_active });
      setNotice({ type: 'success', message: `Banner "${b.title}" ${!b.is_active ? 'activated' : 'paused'}.` });
      await loadAll();
      await bumpLiveSync();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to update banner' });
    }
  };

  const handleDeleteBanner = async (id) => {
    if (!window.confirm('Delete this banner permanently?')) return;
    try {
      await apiClient.delete(`/cms/banners/${id}`);
      setNotice({ type: 'success', message: 'Banner deleted.' });
      await loadAll();
      await bumpLiveSync();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to delete banner' });
    }
  };

  const updateCfg = (patch) =>
    setSectionDraft((prev) => ({
      ...prev,
      section_config: { ...(prev?.section_config || {}), ...patch },
    }));

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Total Chairman Homepage Control"
        title="Dynamic Homepage CMS Studio"
        subtitle="Orchestrate every homepage section, visibility, order, hero slides, announcement ticker, stats, leadership messages, facilities, and admissions CTAs live."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Open Live Homepage
            </a>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onClear={() => setNotice(null)} onDismiss={() => setNotice(null)} />}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white border border-slate-200 rounded-2xl p-2 shadow-2xs">
        {[
          { id: 'sections', label: '1. Sections Order & Settings', icon: Layers },
          { id: 'content', label: '2. Hero, Stats, Leadership & Facilities', icon: Globe },
          { id: 'banners', label: '3. Hero Slides & Announcement Ticker', icon: Megaphone },
          { id: 'preview', label: '4. Live Homepage Preview', icon: Eye },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                active
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading live Homepage CMS configuration...
        </div>
      ) : (
        <>
          {/* TAB 1: SECTIONS ORCHESTRATOR */}
          {activeTab === 'sections' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Homepage Section Orchestrator ({sections.length} Sections)</h2>
                  <p className="text-xs text-slate-500">
                    Reorder sections top-to-bottom, toggle live visibility, or edit headings, item limits, and section content.
                  </p>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {sections.filter((s) => s.is_visible).length} Visible / {sections.filter((s) => !s.is_visible).length} Hidden
                </span>
              </div>

              {sections.map((sec, idx) => {
                const isEditing = editingKey === sec.section_key;
                const cfg = sectionDraft?.section_config || {};
                return (
                  <div key={sec.section_key} className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            #{idx + 1}
                          </span>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                            {sec.section_key}
                          </span>
                          <h3 className="text-sm font-bold text-slate-900">{sec.display_name}</h3>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              sec.is_visible ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {sec.is_visible ? 'Visible' : 'Hidden'}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Max items: {sec.max_items || 4} • {sec.layout_style || 'grid'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 truncate">
                          <strong>{sec.heading || 'No custom heading'}</strong>
                          {sec.subheading ? ` — ${sec.subheading}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSection(idx, -1)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-35"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sections.length - 1}
                          onClick={() => handleMoveSection(idx, 1)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-35"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openSectionEditor(sec)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                            isEditing
                              ? 'bg-blue-50 border-blue-300 text-blue-700'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {isEditing ? 'Close Editor' : 'Configure'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSection(sec)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                            sec.is_visible ? 'bg-slate-100 text-slate-800 hover:bg-slate-200' : 'bg-blue-600 text-white hover:bg-blue-700'
                          }`}
                        >
                          {sec.is_visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {sec.is_visible ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </div>

                    {isEditing && sectionDraft && (
                      <form onSubmit={handleSaveSection} className="p-5 bg-slate-50 border-t border-slate-200 space-y-4 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">Admin Section Name</label>
                            <input
                              value={sectionDraft.display_name}
                              onChange={(e) => setSectionDraft({ ...sectionDraft, display_name: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">Eyebrow / Badge Label</label>
                            <input
                              value={cfg.eyebrow || ''}
                              onChange={(e) => updateCfg({ eyebrow: e.target.value })}
                              placeholder="Optional section eyebrow"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">Max Displayed Items</label>
                            <input
                              type="number"
                              min={1}
                              max={24}
                              value={sectionDraft.max_items}
                              onChange={(e) => setSectionDraft({ ...sectionDraft, max_items: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">Layout Variant</label>
                            <select
                              value={sectionDraft.layout_style}
                              onChange={(e) => setSectionDraft({ ...sectionDraft, layout_style: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                            >
                              {LAYOUT_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">Section Public Heading</label>
                            <input
                              value={sectionDraft.heading}
                              onChange={(e) => setSectionDraft({ ...sectionDraft, heading: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">Section Public Subheading</label>
                            <input
                              value={sectionDraft.subheading}
                              onChange={(e) => setSectionDraft({ ...sectionDraft, subheading: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                            />
                          </div>
                        </div>

                        {sec.section_key === 'hero' && (
                          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                            <div className="font-bold text-slate-900">Hero Buttons, Highlights & Accreditation Card</div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                              <input
                                placeholder="Primary CTA Label"
                                value={cfg.primaryCtaLabel || ''}
                                onChange={(e) => updateCfg({ primaryCtaLabel: e.target.value })}
                                className="px-3 py-2 rounded-lg border border-slate-200"
                              />
                              <input
                                placeholder="Primary CTA URL (e.g. /admissions)"
                                value={cfg.primaryCtaUrl || ''}
                                onChange={(e) => updateCfg({ primaryCtaUrl: e.target.value })}
                                className="px-3 py-2 rounded-lg border border-slate-200"
                              />
                              <input
                                placeholder="Secondary CTA Label"
                                value={cfg.secondaryCtaLabel || ''}
                                onChange={(e) => updateCfg({ secondaryCtaLabel: e.target.value })}
                                className="px-3 py-2 rounded-lg border border-slate-200"
                              />
                              <input
                                placeholder="Secondary CTA URL (e.g. #about)"
                                value={cfg.secondaryCtaUrl || ''}
                                onChange={(e) => updateCfg({ secondaryCtaUrl: e.target.value })}
                                className="px-3 py-2 rounded-lg border border-slate-200"
                              />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="font-semibold text-slate-700 block mb-1">Trust Highlights (one per line)</label>
                                <textarea
                                  rows={3}
                                  value={
                                    Array.isArray(cfg.highlights)
                                      ? cfg.highlights.join('\n')
                                      : DEFAULT_HERO_HIGHLIGHTS.join('\n')
                                  }
                                  onChange={(e) =>
                                    updateCfg({
                                      highlights: e.target.value
                                        .split('\n')
                                        .map((line) => line.trim())
                                        .filter(Boolean),
                                    })
                                  }
                                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="font-semibold text-slate-700 block">Floating Accreditation Badge Card</label>
                                <input
                                  placeholder="Badge Title (e.g. BIE Recognized)"
                                  value={cfg.floatingTitle || ''}
                                  onChange={(e) => updateCfg({ floatingTitle: e.target.value })}
                                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                                />
                                <input
                                  placeholder="Badge Note (e.g. Admissions Open for MPC, BiPC & CEC)"
                                  value={cfg.floatingNote || ''}
                                  onChange={(e) => updateCfg({ floatingNote: e.target.value })}
                                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        {sec.section_key === 'about' && (
                          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                            <div className="font-bold text-slate-900">About Section Image & Value Pillars</div>
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                placeholder="Campus Architecture / About Section Image URL"
                                value={cfg.imageUrl || ''}
                                onChange={(e) => updateCfg({ imageUrl: e.target.value })}
                                className="flex-1 px-3 py-2 rounded-lg border border-slate-200"
                              />
                              <FilePickerButton
                                label="Upload About Image"
                                accept="image/*"
                                onFileLoaded={(r) => r?.dataUrl && updateCfg({ imageUrl: r.dataUrl })}
                              />
                            </div>
                          </div>
                        )}

                        {(sec.section_key === 'admissions_cta' || sec.section_key === 'contact_cta') && (
                          <div className="p-4 rounded-xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              placeholder="Primary Button Label"
                              value={cfg.ctaLabel || ''}
                              onChange={(e) => updateCfg({ ctaLabel: e.target.value })}
                              className="px-3 py-2 rounded-lg border border-slate-200"
                            />
                            <input
                              placeholder="Primary Button URL"
                              value={cfg.ctaUrl || ''}
                              onChange={(e) => updateCfg({ ctaUrl: e.target.value })}
                              className="px-3 py-2 rounded-lg border border-slate-200"
                            />
                          </div>
                        )}

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingKey('');
                              setSectionDraft(null);
                            }}
                            className="px-4 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            disabled={saving}
                            type="submit"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                          >
                            <Save className="w-3.5 h-3.5" /> Save Section
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: GLOBAL HERO, STATS, LEADERSHIP & FACILITIES */}
          {activeTab === 'content' && (
            <form onSubmit={handleSaveGlobalContent} className="space-y-6 text-xs">
              {/* Hero & Identity */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600" /> Hero Section & Institutional Identity
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Full College Name</label>
                    <input value={settingsForm.college_name} onChange={(e) => setSettingsForm({ ...settingsForm, college_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Tagline</label>
                    <input value={settingsForm.tagline} onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Established Year</label>
                    <input value={settingsForm.estd_year} onChange={(e) => setSettingsForm({ ...settingsForm, estd_year: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-semibold text-slate-700 block mb-1">Hero Headline</label>
                    <input value={settingsForm.hero_title} onChange={(e) => setSettingsForm({ ...settingsForm, hero_title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Hero Primary CTA Text</label>
                    <input value={settingsForm.hero_cta_text} onChange={(e) => setSettingsForm({ ...settingsForm, hero_cta_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="font-semibold text-slate-700 block mb-1">Hero Supporting Paragraph</label>
                    <textarea rows={2} value={settingsForm.hero_subtitle} onChange={(e) => setSettingsForm({ ...settingsForm, hero_subtitle: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div className="sm:col-span-2 flex items-end gap-2">
                    <div className="flex-1">
                      <label className="font-semibold text-slate-700 block mb-1">Default Hero Image URL</label>
                      <input value={settingsForm.hero_image_url} onChange={(e) => setSettingsForm({ ...settingsForm, hero_image_url: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                    </div>
                    <FilePickerButton label="Upload Hero Image" accept="image/*" onFileLoaded={(r) => r?.dataUrl && setSettingsForm({ ...settingsForm, hero_image_url: r.dataUrl })} />
                  </div>
                  <div className="flex items-center gap-4 pt-5">
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                      <input type="checkbox" checked={settingsForm.admissions_open} onChange={(e) => setSettingsForm({ ...settingsForm, admissions_open: e.target.checked })} />
                      <span>Admissions Open Badge</span>
                    </label>
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                      <input type="checkbox" checked={settingsForm.show_toppers_on_homepage} onChange={(e) => setSettingsForm({ ...settingsForm, show_toppers_on_homepage: e.target.checked })} />
                      <span>Show Toppers</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Quick Statistics Cards */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Homepage Quick Statistics Strip</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        quick_stats: [...prev.quick_stats, { value: '100%', label: 'New Metric' }],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Metric
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {settingsForm.quick_stats.map((st, idx) => (
                    <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] text-slate-500">Metric #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSettingsForm((prev) => ({
                              ...prev,
                              quick_stats: prev.quick_stats.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-rose-600 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        placeholder="Value (e.g. 99.4%)"
                        value={st.value || ''}
                        onChange={(e) => {
                          const next = [...settingsForm.quick_stats];
                          next[idx] = { ...next[idx], value: e.target.value };
                          setSettingsForm({ ...settingsForm, quick_stats: next });
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                      />
                      <input
                        placeholder="Label"
                        value={st.label || ''}
                        onChange={(e) => {
                          const next = [...settingsForm.quick_stats];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setSettingsForm({ ...settingsForm, quick_stats: next });
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* About, Vision & Leadership Desk */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <h2 className="text-sm font-bold text-slate-900">About, Vision, Mission & Leadership Desk</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Institutional About Overview</label>
                    <textarea rows={3} value={settingsForm.about_text} onChange={(e) => setSettingsForm({ ...settingsForm, about_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Vision Statement</label>
                    <textarea rows={3} value={settingsForm.vision_text} onChange={(e) => setSettingsForm({ ...settingsForm, vision_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Mission Statement</label>
                    <textarea rows={3} value={settingsForm.mission_text} onChange={(e) => setSettingsForm({ ...settingsForm, mission_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="font-bold text-slate-900">Chairman Profile & Welcome Note</div>
                    <input placeholder="Chairman Name" value={settingsForm.chairman_name} onChange={(e) => setSettingsForm({ ...settingsForm, chairman_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white" />
                    <textarea rows={2} placeholder="Chairman Welcome Message" value={settingsForm.chairman_message} onChange={(e) => setSettingsForm({ ...settingsForm, chairman_message: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white" />
                  </div>
                  <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="font-bold text-slate-900">Principal Profile & Desk Message</div>
                    <input placeholder="Principal Name" value={settingsForm.principal_name} onChange={(e) => setSettingsForm({ ...settingsForm, principal_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white" />
                    <textarea rows={2} placeholder="Principal Message" value={settingsForm.principal_message} onChange={(e) => setSettingsForm({ ...settingsForm, principal_message: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white" />
                  </div>
                </div>
              </div>

              {/* Campus Facilities Showcase */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Campus Facilities Showcase Cards</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        facilities_showcase: [
                          ...prev.facilities_showcase,
                          { title: 'New Campus Facility', category: 'Laboratories', metric: 'Modern Unit', description: '', imageUrl: '' },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Facility
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {settingsForm.facilities_showcase.map((fac, idx) => (
                    <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800">Facility #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSettingsForm((prev) => ({
                              ...prev,
                              facilities_showcase: prev.facilities_showcase.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          placeholder="Title"
                          value={fac.title || ''}
                          onChange={(e) => {
                            const next = [...settingsForm.facilities_showcase];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setSettingsForm({ ...settingsForm, facilities_showcase: next });
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                        />
                        <input
                          placeholder="Category (Laboratories / Library / Tech / Campus)"
                          value={fac.category || ''}
                          onChange={(e) => {
                            const next = [...settingsForm.facilities_showcase];
                            next[idx] = { ...next[idx], category: e.target.value };
                            setSettingsForm({ ...settingsForm, facilities_showcase: next });
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          placeholder="Metric Badge (e.g. 6 Specialized Labs)"
                          value={fac.metric || ''}
                          onChange={(e) => {
                            const next = [...settingsForm.facilities_showcase];
                            next[idx] = { ...next[idx], metric: e.target.value };
                            setSettingsForm({ ...settingsForm, facilities_showcase: next });
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                        />
                        <input
                          placeholder="Image URL"
                          value={fac.imageUrl || ''}
                          onChange={(e) => {
                            const next = [...settingsForm.facilities_showcase];
                            next[idx] = { ...next[idx], imageUrl: e.target.value };
                            setSettingsForm({ ...settingsForm, facilities_showcase: next });
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Facility description"
                        value={fac.description || ''}
                        onChange={(e) => {
                          const next = [...settingsForm.facilities_showcase];
                          next[idx] = { ...next[idx], description: e.target.value };
                          setSettingsForm({ ...settingsForm, facilities_showcase: next });
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Admissions Banner & Helpline */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Admissions Open CTA Banner & Campus Contact</h2>
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={settingsForm.admissions_banner_config?.enabled !== false}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          admissions_banner_config: { ...settingsForm.admissions_banner_config, enabled: e.target.checked },
                        })
                      }
                    />
                    <span>Enable Admissions CTA Banner</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <input
                    placeholder="Admissions Badge"
                    value={settingsForm.admissions_banner_config?.badge || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        admissions_banner_config: { ...settingsForm.admissions_banner_config, badge: e.target.value },
                      })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    placeholder="Admissions Headline"
                    value={settingsForm.admissions_banner_config?.headline || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        admissions_banner_config: { ...settingsForm.admissions_banner_config, headline: e.target.value },
                      })
                    }
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <textarea
                    rows={2}
                    placeholder="Admissions Subtext"
                    value={settingsForm.admissions_banner_config?.subtext || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        admissions_banner_config: { ...settingsForm.admissions_banner_config, subtext: e.target.value },
                      })
                    }
                    className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    placeholder="Primary CTA Label"
                    value={settingsForm.admissions_banner_config?.ctaLabel || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        admissions_banner_config: { ...settingsForm.admissions_banner_config, ctaLabel: e.target.value },
                      })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    placeholder="Primary CTA URL"
                    value={settingsForm.admissions_banner_config?.ctaUrl || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        admissions_banner_config: { ...settingsForm.admissions_banner_config, ctaUrl: e.target.value },
                      })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    placeholder="Admissions Helpline Phone"
                    value={settingsForm.admission_phone || settingsForm.phone}
                    onChange={(e) => setSettingsForm({ ...settingsForm, admission_phone: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    placeholder="Admissions Email"
                    value={settingsForm.admission_email || settingsForm.email}
                    onChange={(e) => setSettingsForm({ ...settingsForm, admission_email: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    placeholder="Office Hours"
                    value={settingsForm.office_hours}
                    onChange={(e) => setSettingsForm({ ...settingsForm, office_hours: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    placeholder="Google Maps Embed / Directions URL"
                    value={settingsForm.campus_map_embed_url}
                    onChange={(e) => setSettingsForm({ ...settingsForm, campus_map_embed_url: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  disabled={saving}
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Publishing Changes...' : 'Save & Publish Homepage Content Live'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: HERO SLIDES & ANNOUNCEMENT BANNERS */}
          {activeTab === 'banners' && (
            <div className="space-y-6 text-xs">
              <form onSubmit={handleCreateBanner} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <h2 className="text-sm font-bold text-slate-900">Publish Hero Slide or Live Announcement Ticker Item</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    required
                    placeholder="Title / Ticker Headline *"
                    value={bannerDraft.title}
                    onChange={(e) => setBannerDraft({ ...bannerDraft, title: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    placeholder="Badge Text (e.g. Admissions Open / Urgent)"
                    value={bannerDraft.badge_text}
                    onChange={(e) => setBannerDraft({ ...bannerDraft, badge_text: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <select
                    value={bannerDraft.placement}
                    onChange={(e) => setBannerDraft({ ...bannerDraft, placement: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="hero">Hero Carousel Slide</option>
                    <option value="announcement_bar">Top Announcement Bar</option>
                    <option value="admissions">Admissions Spotlight Banner</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  placeholder="Subtitle / Supporting description"
                  value={bannerDraft.subtitle}
                  onChange={(e) => setBannerDraft({ ...bannerDraft, subtitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 flex items-center gap-2">
                    <input
                      placeholder="Banner Image URL (optional for announcement bar)"
                      value={bannerDraft.image_url}
                      onChange={(e) => setBannerDraft({ ...bannerDraft, image_url: e.target.value })}
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200"
                    />
                    <FilePickerButton label="Upload Slide Image" accept="image/*" onFileLoaded={(r) => r?.dataUrl && setBannerDraft({ ...bannerDraft, image_url: r.dataUrl })} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="CTA Label"
                      value={bannerDraft.cta_text}
                      onChange={(e) => setBannerDraft({ ...bannerDraft, cta_text: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-200"
                    />
                    <input
                      placeholder="CTA URL"
                      value={bannerDraft.cta_url}
                      onChange={(e) => setBannerDraft({ ...bannerDraft, cta_url: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-200"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    disabled={saving}
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Publish Banner Live
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {banners.map((b) => (
                  <div key={b.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between">
                    {b.image_url && (
                      <div className="h-32 bg-slate-100 overflow-hidden">
                        <img src={b.image_url} alt={b.title} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                          {b.placement}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${b.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                          {b.is_active ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-slate-900">{b.title}</h3>
                      {b.subtitle && <p className="text-slate-600 line-clamp-2">{b.subtitle}</p>}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => handleToggleBanner(b)}
                          className="text-blue-600 font-semibold hover:underline"
                        >
                          {b.is_active ? 'Pause Banner' : 'Activate Banner'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBanner(b.id)}
                          className="text-rose-600 font-semibold inline-flex items-center gap-1 hover:underline"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: LIVE PREVIEW */}
          {activeTab === 'preview' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('desktop')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      previewMode === 'desktop' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" /> Desktop View
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('mobile')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      previewMode === 'mobile' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" /> Mobile View
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewVersion((v) => v + 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Reload Live Preview
                </button>
              </div>

              <div className="bg-slate-100 rounded-xl p-3 flex justify-center overflow-x-auto">
                <iframe
                  key={previewVersion}
                  title="Live College Homepage Preview"
                  src={`/?preview=${previewVersion}`}
                  className="bg-white rounded-xl border border-slate-300 shadow-sm transition-all"
                  style={{
                    width: previewMode === 'mobile' ? '390px' : '100%',
                    height: '720px',
                  }}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default HomepageCmsStudio;
