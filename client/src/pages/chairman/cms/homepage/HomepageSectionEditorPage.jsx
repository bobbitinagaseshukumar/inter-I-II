import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Image as ImageIcon, Plus, Rocket, Save, Trash2 } from 'lucide-react';
import apiClient from '../../../../api/client';
import { usePublicCms } from '../../../../context/PublicCmsContext';
import { useSettings } from '../../../../context/SettingsContext';
import { ChairmanHeader, ToastBanner, FilePickerButton } from '../../ChairmanShared';
import HomepageDraftToolbar from './HomepageDraftToolbar';
import MediaPickerModal from '../../../../components/media/MediaPickerModal';
import { resolveMediaUrl } from '../../../../components/media/mediaUtils';
import { ExpandedSectionControls, SectionAppearanceAndPreview } from './editors/ExpandedSectionControls';

const META = {
  hero: { title: 'Hero Section Editor', subtitle: 'Edit main headline, supporting text, primary/secondary buttons, campus photo, alignment, and highlights.' },
  principal_message: { title: "Principal's Welcome Message Editor", subtitle: 'Select Principal from institutional records, crop portrait, edit welcome message, signature, and layout.' },
  chairman_message: { title: "Chairman's Message Editor", subtitle: 'Edit Chairman photograph, designation, message, supporting image, signature, and quotation/split layout.' },
  vision_mission: { title: 'Vision, Mission & Core Values Editor', subtitle: 'Independently configure institutional Vision, Mission, unlimited Core Values, icons, images, and layout.' },
  about: { title: 'College Introduction Editor', subtitle: 'Edit institutional introduction, vision & mission, leadership notes, campus photo, and value pillars.' },
  stats: { title: 'Statistics Editor', subtitle: 'Add, edit, remove, reorder, and toggle institutional statistics displayed on the homepage.' },
  branches: { title: 'Academic Programs Editor', subtitle: 'Configure homepage Academic Programs heading, layout, selected live branches, and CTA.' },
  faculty_highlights: { title: 'Faculty Spotlight Editor', subtitle: 'Select approved public faculty profiles from Faculty Management, reorder cards, and switch layout.' },
  student_features: { title: 'Why Choose Us Editor', subtitle: 'Edit Why Choose Us heading, unlimited highlight cards, icons, images, links, and layout.' },
  facilities: { title: 'Campus Facilities Editor', subtitle: 'Manage independently editable Library, Laboratories, Classrooms, Sports, and multi-photo facility cards.' },
  gallery: { title: 'Campus Photo Gallery Editor', subtitle: 'Add/reorder curated photos from Media Library, configure captions, categories, lightbox & masonry/carousel.' },
  events: { title: 'Upcoming Events Editor', subtitle: 'Configure live approved Events Management highlights, category filters, and homepage layout.' },
  calendar: { title: 'Academic Calendar Editor', subtitle: 'Manage homepage important academic dates linked with approved Academic Calendar & Exams.' },
  quick_resources: { title: 'Important Downloads Editor', subtitle: 'Feature approved public prospectus, academic calendar, and syllabus downloads.' },
  campus_life: { title: 'Campus Life Editor', subtitle: 'Edit featured campus spotlight image, clubs, activities, and student events links.' },
  portal_quick_links: { title: 'Parent & Student Center Editor', subtitle: 'Customize quick links to Student Login, Parent Login, Circulars, Calendar, and Contact.' },
  faq: { title: 'FAQ Manager & Editor', subtitle: 'Add, edit, categorize, feature, and reorder public Frequently Asked Questions.' },
  news: { title: 'News & Announcements Placement', subtitle: 'Configure how centralized News, Timetables, Exams, and Holidays display on the homepage.' },
  achievements: { title: 'Student Success Stories Editor', subtitle: 'Highlight consent-verified toppers and student achievements with category & year filters.' },
  reviews: { title: 'Testimonials & Reviews Editor', subtitle: 'Moderate consent-verified parent & student testimonials and choose display layout.' },
  admission_info: { title: 'Final Admission Info Editor', subtitle: 'Connect homepage admission block to open campaigns, deadlines, and online application.' },
  admissions_cta: { title: 'Admission Call-to-Action Editor', subtitle: 'Edit admissions banner heading, background, CTA button, and helpline details.' },
  newsletter: { title: 'Newsletter Subscription Editor', subtitle: 'Configure public updates subscription box, privacy notice, and inspect active subscribers.' },
  contact_cta: { title: 'Campus Visit & Location Editor', subtitle: 'Edit Schedule Campus Visit heading, campus photo, directions, hours, and enquiry form.' },
  contact_info: { title: 'Contact Information Editor', subtitle: 'Edit official college address, phones, emails, office hours, and Google Maps link.' },
};

export const HomepageSectionEditorPage = ({ sectionKey: propKey }) => {
  const { sectionKey: paramKey } = useParams();
  const effectiveKey = propKey || paramKey || 'hero';
  const isContactInfoMode = effectiveKey === 'contact_info';
  const dbSectionKey = isContactInfoMode ? 'contact_cta' : effectiveKey;

  const { refresh: refreshPublic } = usePublicCms();
  const { refreshSettings } = useSettings();

  const [draftState, setDraftState] = useState(null);
  const [previewBoot, setPreviewBoot] = useState(null);
  const [sources, setSources] = useState(null);
  const [section, setSection] = useState(null);
  const [settingsForm, setSettingsForm] = useState({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [mediaModal, setMediaModal] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, srcRes, prevRes] = await Promise.all([
        apiClient.get('/cms/homepage/draft'),
        apiClient.get('/cms/homepage/sources').catch(() => ({ data: null })),
        apiClient.get('/cms/homepage/preview').catch(() => ({ data: null })),
      ]);
      const d = res?.data || {};
      setDraftState(d);
      setSources(srcRes?.data || null);
      setPreviewBoot(prevRes?.data || null);
      const sec = (d.sections || []).find((s) => s.section_key === dbSectionKey) || null;
      setSection(
        sec
          ? {
              ...sec,
              section_config: { ...(sec.section_config || {}) },
              style_config: { ...(sec.style_config || {}) },
            }
          : null
      );
      setSettingsForm(d.settings || {});
      setDirty(false);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load section editor' });
    } finally {
      setLoading(false);
    }
  }, [dbSectionKey]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const setSec = (patch) => {
    setDirty(true);
    setSection((prev) => ({ ...(prev || {}), ...patch }));
  };

  const setCfg = (patch) => {
    setDirty(true);
    setSection((prev) => ({
      ...(prev || {}),
      section_config: { ...(prev?.section_config || {}), ...patch },
    }));
  };

  const setStyle = (patch) => {
    setDirty(true);
    setSection((prev) => ({
      ...(prev || {}),
      style_config: { ...(prev?.style_config || {}), ...patch },
    }));
  };

  const setGlobal = (patch) => {
    setDirty(true);
    setSettingsForm((prev) => ({ ...prev, ...patch }));
  };

  const saveChanges = async (publishNow = false) => {
    setSaving(true);
    try {
      const saveAsDraft = !publishNow;
      if (section) {
        await apiClient.patch(`/cms/homepage-sections/${dbSectionKey}`, {
          display_name: section.display_name,
          is_visible: section.is_visible,
          heading: section.heading,
          subheading: section.subheading,
          max_items: Number(section.max_items) || 4,
          layout_style: section.layout_style || 'grid',
          section_config: section.section_config || {},
          style_config: section.style_config || {},
          save_as_draft: saveAsDraft,
          expected_version: draftState?.homepageVersion,
          expected_draft_updated_at: section.updated_at,
        });
      }

      // Persist coupled college_settings fields safely (Draft or Live)
      const settingsPayload = {
        save_as_draft: saveAsDraft,
        ...(dbSectionKey === 'hero'
          ? {
              hero_title: settingsForm.hero_title,
              hero_subtitle: settingsForm.hero_subtitle,
              hero_cta_text: settingsForm.hero_cta_text,
              hero_image_url: settingsForm.hero_image_url,
            }
          : {}),
        ...(dbSectionKey === 'about'
          ? {
              about_text: settingsForm.about_text,
              vision_text: settingsForm.vision_text,
              mission_text: settingsForm.mission_text,
              chairman_name: settingsForm.chairman_name,
              chairman_message: settingsForm.chairman_message,
              principal_name: settingsForm.principal_name,
              principal_message: settingsForm.principal_message,
            }
          : {}),
        ...(dbSectionKey === 'stats' ? { quick_stats: settingsForm.quick_stats || [] } : {}),
        ...(dbSectionKey === 'facilities' ? { facilities_showcase: settingsForm.facilities_showcase || [] } : {}),
        ...(dbSectionKey === 'achievements' ? { show_toppers_on_homepage: settingsForm.show_toppers_on_homepage !== false } : {}),
        ...(dbSectionKey === 'admissions_cta'
          ? {
              admissions_banner_config: settingsForm.admissions_banner_config || {},
              admission_phone: settingsForm.admission_phone,
              admission_email: settingsForm.admission_email,
            }
          : {}),
        ...(dbSectionKey === 'contact_cta'
          ? {
              college_name: settingsForm.college_name,
              address: settingsForm.address,
              phone: settingsForm.phone,
              email: settingsForm.email,
              office_hours: settingsForm.office_hours,
              campus_map_embed_url: settingsForm.campus_map_embed_url,
            }
          : {}),
      };

      await apiClient.patch('/cms/settings', settingsPayload);
      if (publishNow) {
        await Promise.all([refreshPublic?.(), refreshSettings?.()]);
      }
      setNotice({
        type: 'success',
        message: publishNow ? 'Changes saved and published live!' : 'Draft saved. Preview before publishing live.',
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const info = META[effectiveKey] || {
    title: section?.display_name || 'Custom Homepage Section Editor',
    subtitle: 'Configure section heading, content blocks, styling, and visibility.',
  };
  const cfg = section?.section_config || {};
  const styleCfg = section?.style_config || {};

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Management • Dedicated Section Editor"
        title={info.title}
        subtitle={info.subtitle}
        actions={
          <Link
            to="/admin/website/homepage/sections"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Section Manager
          </Link>
        }
      />
      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} onClear={() => setNotice(null)} />}
      <HomepageDraftToolbar draftState={draftState} onRefresh={loadData} onNotice={setNotice} hasUnsavedLocal={dirty} />

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">Loading editor...</div>
      ) : !section && !isContactInfoMode ? (
        <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center text-xs text-rose-700">Section "{effectiveKey}" not found.</div>
      ) : (
        <div className="space-y-6 text-xs">
          {/* Core Section Heading & Visibility */}
          {section && !isContactInfoMode && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-slate-900">Heading, Subheading & Visibility</h2>
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input type="checkbox" checked={section.is_visible !== false} onChange={(e) => setSec({ is_visible: e.target.checked })} />
                  <span>Visible on Public Homepage</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Eyebrow Label</label>
                  <input value={cfg.eyebrow || ''} onChange={(e) => setCfg({ eyebrow: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold text-slate-700 block mb-1">Main Heading</label>
                  <input value={section.heading || ''} onChange={(e) => setSec({ heading: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div className="sm:col-span-3">
                  <label className="font-semibold text-slate-700 block mb-1">Supporting Description / Subheading</label>
                  <textarea rows={2} value={section.subheading || ''} onChange={(e) => setSec({ subheading: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Max Displayed Items</label>
                  <input type="number" min={1} max={24} value={section.max_items || 4} onChange={(e) => setSec({ max_items: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Layout Template</label>
                  <select value={section.layout_style || 'grid'} onChange={(e) => setSec({ layout_style: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                    <option value="split">Split</option>
                    <option value="grid">Grid</option>
                    <option value="banner">Banner</option>
                    <option value="list">List</option>
                    <option value="carousel">Carousel</option>
                    <option value="ticker">Ticker</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* HERO SPECIFIC */}
          {dbSectionKey === 'hero' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Hero Buttons, Media Placement & Trust Highlights</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Primary Button Text</label>
                  <input value={cfg.primaryCtaLabel || settingsForm.hero_cta_text || ''} onChange={(e) => { setCfg({ primaryCtaLabel: e.target.value }); setGlobal({ hero_cta_text: e.target.value }); }} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Primary Destination URL</label>
                  <input value={cfg.primaryCtaUrl || '/admissions'} onChange={(e) => setCfg({ primaryCtaUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Secondary Button Text</label>
                  <input value={cfg.secondaryCtaLabel || ''} onChange={(e) => setCfg({ secondaryCtaLabel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Secondary Destination URL</label>
                  <input value={cfg.secondaryCtaUrl || '#about'} onChange={(e) => setCfg({ secondaryCtaUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 flex items-end gap-2">
                  {(cfg.imageUrl || settingsForm.hero_image_url) && (
                    <img src={resolveMediaUrl(cfg.imageUrl || settingsForm.hero_image_url)} alt="Hero thumbnail" className="w-12 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                  )}
                  <div className="flex-1">
                    <label className="font-semibold text-slate-700 block mb-1">Hero Campus Image URL</label>
                    <input value={cfg.imageUrl || settingsForm.hero_image_url || ''} onChange={(e) => { setCfg({ imageUrl: e.target.value }); setGlobal({ hero_image_url: e.target.value }); }} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setMediaModal({
                        sectionKey: 'hero',
                        fieldKey: 'imageUrl',
                        onApply: (picked) => {
                          setCfg({
                            imageUrl: picked.url,
                            imageMedia: picked,
                            imageCrop: picked.fitMode || 'cover',
                          });
                          setGlobal({ hero_image_url: picked.url });
                        },
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> Media Library / Crop
                  </button>
                  <FilePickerButton label="Quick File" accept="image/*" onFileLoaded={(r) => { if (r?.dataUrl) { setCfg({ imageUrl: r.dataUrl }); setGlobal({ hero_image_url: r.dataUrl }); } }} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Image Position</label>
                    <select value={cfg.imagePosition || 'right'} onChange={(e) => setCfg({ imagePosition: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                      <option value="right">Right</option>
                      <option value="left">Left</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Image Crop</label>
                    <select value={cfg.imageCrop || 'cover'} onChange={(e) => setCfg({ imageCrop: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                      <option value="cover">Cover</option>
                      <option value="contain">Contain</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Default Hero Fallback Headline</label>
                  <input value={settingsForm.hero_title || ''} onChange={(e) => setGlobal({ hero_title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Badge Text</label>
                  <input value={cfg.badgeText || ''} onChange={(e) => setCfg({ badgeText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                <input type="checkbox" checked={Boolean(cfg.preferSectionContent)} onChange={(e) => setCfg({ preferSectionContent: e.target.checked })} />
                <span>Always use this Hero Section heading/CTA instead of Hero Banners carousel</span>
              </label>
            </div>
          )}

          {/* COLLEGE INTRODUCTION (ABOUT) */}
          {dbSectionKey === 'about' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">College Narrative, Vision, Leadership & Photo</h2>
              <div className="flex flex-wrap items-end gap-2">
                {cfg.imageUrl && (
                  <img src={resolveMediaUrl(cfg.imageUrl)} alt="Intro thumbnail" className="w-12 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                )}
                <div className="flex-1">
                  <label className="font-semibold text-slate-700 block mb-1">College Photograph URL</label>
                  <input value={cfg.imageUrl || ''} onChange={(e) => setCfg({ imageUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setMediaModal({
                      sectionKey: 'about',
                      fieldKey: 'imageUrl',
                      onApply: (picked) => setCfg({ imageUrl: picked.url, imageMedia: picked }),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                >
                  <ImageIcon className="w-3.5 h-3.5" /> Media Library / Crop
                </button>
                <FilePickerButton label="Quick File" accept="image/*" onFileLoaded={(r) => r?.dataUrl && setCfg({ imageUrl: r.dataUrl })} />
                <select value={cfg.imagePosition || 'left'} onChange={(e) => setCfg({ imagePosition: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="left">Photo Left</option>
                  <option value="right">Photo Right</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">About Text</label>
                  <textarea rows={3} value={settingsForm.about_text || ''} onChange={(e) => setGlobal({ about_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Extra Supporting Paragraph</label>
                  <textarea rows={3} value={cfg.extraParagraph || ''} onChange={(e) => setCfg({ extraParagraph: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Vision Statement</label>
                  <textarea rows={2} value={settingsForm.vision_text || ''} onChange={(e) => setGlobal({ vision_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Mission Statement</label>
                  <textarea rows={2} value={settingsForm.mission_text || ''} onChange={(e) => setGlobal({ mission_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Learn More CTA Label</label>
                  <input value={cfg.ctaLabel || ''} onChange={(e) => setCfg({ ctaLabel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Learn More URL</label>
                  <input value={cfg.ctaUrl || '/about'} onChange={(e) => setCfg({ ctaUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
              </div>
            </div>
          )}

          {/* STATISTICS */}
          {dbSectionKey === 'stats' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Verified Institutional Statistics</h2>
                <button
                  type="button"
                  onClick={() => setGlobal({ quick_stats: [...(settingsForm.quick_stats || []), { value: '100%', label: 'Verified Metric', prefix: '', suffix: '' }] })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Statistic
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(settingsForm.quick_stats || []).map((st, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-700">Statistic #{idx + 1}</span>
                      <button type="button" onClick={() => setGlobal({ quick_stats: settingsForm.quick_stats.filter((_, i) => i !== idx) })} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input placeholder="Prefix" value={st.prefix || ''} onChange={(e) => { const next = [...settingsForm.quick_stats]; next[idx] = { ...st, prefix: e.target.value }; setGlobal({ quick_stats: next }); }} className="px-2 py-1.5 rounded border border-slate-200 bg-white" />
                      <input placeholder="Value" value={st.value || ''} onChange={(e) => { const next = [...settingsForm.quick_stats]; next[idx] = { ...st, value: e.target.value }; setGlobal({ quick_stats: next }); }} className="px-2 py-1.5 rounded border border-slate-200 bg-white font-bold" />
                      <input placeholder="Suffix" value={st.suffix || ''} onChange={(e) => { const next = [...settingsForm.quick_stats]; next[idx] = { ...st, suffix: e.target.value }; setGlobal({ quick_stats: next }); }} className="px-2 py-1.5 rounded border border-slate-200 bg-white" />
                    </div>
                    <input placeholder="Label" value={st.label || ''} onChange={(e) => { const next = [...settingsForm.quick_stats]; next[idx] = { ...st, label: e.target.value }; setGlobal({ quick_stats: next }); }} className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STUDENT FEATURES / CAMPUS LIFE / CUSTOM CARDS */}
          {(dbSectionKey === 'student_features' || dbSectionKey === 'campus_life' || section?.section_type === 'custom') && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              {dbSectionKey === 'campus_life' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-4 border-b border-slate-100">
                  <input placeholder="Featured Campus Life Title" value={cfg.featuredTitle || ''} onChange={(e) => setCfg({ featuredTitle: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                  <div className="flex gap-2">
                    <input placeholder="Featured Image URL" value={cfg.featuredImageUrl || ''} onChange={(e) => setCfg({ featuredImageUrl: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-slate-200" />
                    <button
                      type="button"
                      onClick={() =>
                        setMediaModal({
                          sectionKey: 'campus_life',
                          fieldKey: 'featuredImageUrl',
                          onApply: (picked) => setCfg({ featuredImageUrl: picked.url, featuredImageMedia: picked }),
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Media Library
                    </button>
                    <FilePickerButton label="Quick" accept="image/*" onFileLoaded={(r) => r?.dataUrl && setCfg({ featuredImageUrl: r.dataUrl })} />
                  </div>
                  <textarea rows={2} placeholder="Featured Description" value={cfg.featuredDescription || ''} onChange={(e) => setCfg({ featuredDescription: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200" />
                </div>
              )}
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  {section?.section_type === 'custom' ? 'Custom Section Content, Image, CTA & Cards' : 'Editable Section Cards'}
                </h2>
                <button
                  type="button"
                  onClick={() => setCfg({ cards: [...(cfg.cards || []), { title: 'New Highlight', description: '', linkUrl: '' }] })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Card
                </button>
              </div>
              {section?.section_type === 'custom' && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Paragraph Body Text</label>
                    <textarea
                      rows={3}
                      placeholder="Write detailed section narrative text..."
                      value={cfg.body || ''}
                      onChange={(e) => setCfg({ body: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Button Label</label>
                      <input value={cfg.ctaLabel || ''} placeholder="e.g. Learn More" onChange={(e) => setCfg({ ctaLabel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white" />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Button Destination URL</label>
                      <input value={cfg.ctaUrl || ''} placeholder="/admissions" onChange={(e) => setCfg({ ctaUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white" />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Image Side</label>
                      <select value={cfg.imagePosition || 'right'} onChange={(e) => setCfg({ imagePosition: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                        <option value="right">Image Right</option>
                        <option value="left">Image Left</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    {cfg.imageUrl && (
                      <img src={resolveMediaUrl(cfg.imageUrl)} alt="Section preview" className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0" />
                    )}
                    <div className="flex-1">
                      <label className="font-semibold text-slate-700 block mb-1">Section Image URL</label>
                      <input value={cfg.imageUrl || ''} placeholder="https://... or Media Library asset" onChange={(e) => setCfg({ imageUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white" />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setMediaModal({
                          sectionKey: dbSectionKey,
                          fieldKey: 'imageUrl',
                          onApply: (picked) => setCfg({ imageUrl: picked.url, imageMedia: picked }),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Media Library / Crop
                    </button>
                  </div>
                </div>
              )}
              {(cfg.cards || []).map((c, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <input placeholder="Card Title" value={c.title || ''} onChange={(e) => { const next = [...cfg.cards]; next[idx] = { ...c, title: e.target.value }; setCfg({ cards: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white font-semibold" />
                  <input placeholder="Description" value={c.description || ''} onChange={(e) => { const next = [...cfg.cards]; next[idx] = { ...c, description: e.target.value }; setCfg({ cards: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                  <div className="flex gap-2">
                    <input placeholder="Link URL" value={c.linkUrl || ''} onChange={(e) => { const next = [...cfg.cards]; next[idx] = { ...c, linkUrl: e.target.value }; setCfg({ cards: next }); }} className="flex-1 px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                    <button type="button" onClick={() => setCfg({ cards: cfg.cards.filter((_, i) => i !== idx) })} className="text-rose-600 px-2"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* FACILITIES */}
          {dbSectionKey === 'facilities' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Campus Facilities Showcase Cards</h2>
                <button
                  type="button"
                  onClick={() => setGlobal({ facilities_showcase: [...(settingsForm.facilities_showcase || []), { title: 'New Facility', category: 'Laboratories', metric: '', description: '', imageUrl: '', isVisible: true }] })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Facility
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(settingsForm.facilities_showcase || []).map((fac, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-bold">Facility #{idx + 1}</span>
                      <button type="button" onClick={() => setGlobal({ facilities_showcase: settingsForm.facilities_showcase.filter((_, i) => i !== idx) })} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                    <input placeholder="Title" value={fac.title || ''} onChange={(e) => { const n = [...settingsForm.facilities_showcase]; n[idx] = { ...fac, title: e.target.value }; setGlobal({ facilities_showcase: n }); }} className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-white font-semibold" />
                    <div className="grid grid-cols-2 gap-2">
                      <input placeholder="Category" value={fac.category || ''} onChange={(e) => { const n = [...settingsForm.facilities_showcase]; n[idx] = { ...fac, category: e.target.value }; setGlobal({ facilities_showcase: n }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                      <input placeholder="Metric Badge" value={fac.metric || ''} onChange={(e) => { const n = [...settingsForm.facilities_showcase]; n[idx] = { ...fac, metric: e.target.value }; setGlobal({ facilities_showcase: n }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                    </div>
                    <div className="flex gap-1.5">
                      <input placeholder="Image URL" value={fac.imageUrl || ''} onChange={(e) => { const n = [...settingsForm.facilities_showcase]; n[idx] = { ...fac, imageUrl: e.target.value }; setGlobal({ facilities_showcase: n }); }} className="flex-1 px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                      <button
                        type="button"
                        onClick={() =>
                          setMediaModal({
                            sectionKey: 'facilities',
                            fieldKey: 'imageUrl',
                            entityId: String(idx),
                            onApply: (picked) => {
                              const n = [...settingsForm.facilities_showcase];
                              n[idx] = { ...fac, imageUrl: picked.url, imageMedia: picked };
                              setGlobal({ facilities_showcase: n });
                            },
                          })
                        }
                        className="px-2.5 py-1.5 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700"
                      >
                        Pick / Crop
                      </button>
                    </div>
                    <textarea rows={2} placeholder="Description" value={fac.description || ''} onChange={(e) => { const n = [...settingsForm.facilities_showcase]; n[idx] = { ...fac, description: e.target.value }; setGlobal({ facilities_showcase: n }); }} className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ADMISSIONS CTA */}
          {dbSectionKey === 'admissions_cta' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Admissions Banner & Helpline Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input placeholder="Badge Label" value={settingsForm.admissions_banner_config?.badge || ''} onChange={(e) => setGlobal({ admissions_banner_config: { ...(settingsForm.admissions_banner_config || {}), badge: e.target.value } })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input placeholder="Primary CTA Label" value={cfg.ctaLabel || ''} onChange={(e) => setCfg({ ctaLabel: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input placeholder="Admissions Phone" value={settingsForm.admission_phone || ''} onChange={(e) => setGlobal({ admission_phone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input placeholder="Admissions Email" value={settingsForm.admission_email || ''} onChange={(e) => setGlobal({ admission_email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
          )}

          {/* CONTACT INFO / CAMPUS VISIT */}
          {dbSectionKey === 'contact_cta' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Campus Contact Info &amp; Homepage Form Selector</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Homepage Form Mode</label>
                  <select value={cfg.formMode || 'visit'} onChange={(e) => setCfg({ formMode: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                    <option value="visit">Campus Visit Request Form</option>
                    <option value="contact">Compact Contact Enquiry Form</option>
                    <option value="general">General Enquiry Form</option>
                    <option value="admission">Admission Lead Enquiry Form</option>
                    <option value="callback">Callback Request Form</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-800 pb-2">
                    <input type="checkbox" checked={cfg.showForm !== false} onChange={(e) => setCfg({ showForm: e.target.checked })} />
                    <span>Show Enquiry Form on Homepage</span>
                  </label>
                </div>
                <input placeholder="Submit Button Label" value={cfg.ctaLabel || ''} onChange={(e) => setCfg({ ctaLabel: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input placeholder="Official College Name" value={settingsForm.college_name || ''} onChange={(e) => setGlobal({ college_name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input placeholder="Campus Phone" value={settingsForm.phone || ''} onChange={(e) => setGlobal({ phone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input placeholder="Official Email" value={settingsForm.email || ''} onChange={(e) => setGlobal({ email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input placeholder="Office Hours" value={settingsForm.office_hours || ''} onChange={(e) => setGlobal({ office_hours: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                <input placeholder="Full Address" value={settingsForm.address || ''} onChange={(e) => setGlobal({ address: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200" />
                <input placeholder="Google Maps Embed / Directions URL" value={settingsForm.campus_map_embed_url || ''} onChange={(e) => setGlobal({ campus_map_embed_url: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
          )}

          {/* ACHIEVEMENTS */}
          {dbSectionKey === 'achievements' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-800">
                <input type="checkbox" checked={settingsForm.show_toppers_on_homepage !== false} onChange={(e) => setGlobal({ show_toppers_on_homepage: e.target.checked })} />
                <span>Display Verified Toppers & Hall of Fame on Homepage</span>
              </label>
            </div>
          )}

          {/* EXPANDED SECTION EDITORS (SECTIONS 1-20 & 18-BLOCK BUILDER) */}
          {section && !isContactInfoMode && (
            <ExpandedSectionControls
              sectionKey={dbSectionKey}
              section={section}
              cfg={cfg}
              setSec={setSec}
              setCfg={setCfg}
              settingsForm={settingsForm}
              setGlobal={setGlobal}
              sources={sources}
              setMediaModal={setMediaModal}
              onNotice={setNotice}
              reloadParent={loadData}
            />
          )}

          {/* INDEPENDENT SECTION APPEARANCE & LIVE VIEWPORT PREVIEW */}
          {section && !isContactInfoMode && (
            <SectionAppearanceAndPreview
              section={section}
              styleCfg={styleCfg}
              setStyle={setStyle}
              setMediaModal={setMediaModal}
              draftState={previewBoot || draftState}
              onRestoreRevision={async (revId) => {
                try {
                  await apiClient.post(`/cms/homepage-sections/${dbSectionKey}/revisions/${revId}/restore`);
                  setNotice({ type: 'success', message: 'Section revision restored in draft!' });
                  await loadData();
                } catch (err) {
                  setNotice({ type: 'error', message: err?.message || 'Restore failed' });
                }
              }}
            />
          )}

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveChanges(false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-800 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> Save as Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveChanges(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 font-semibold text-white disabled:opacity-50"
            >
              <Rocket className="w-4 h-4" /> Save & Publish Live
            </button>
          </div>
        </div>
      )}

      <MediaPickerModal
        open={Boolean(mediaModal)}
        onClose={() => setMediaModal(null)}
        sectionKey={mediaModal?.sectionKey || dbSectionKey}
        fieldKey={mediaModal?.fieldKey || 'imageUrl'}
        entityId={mediaModal?.entityId || null}
        onSelectMedia={(picked) => {
          mediaModal?.onApply?.(picked);
          setNotice({ type: 'success', message: 'Image selected from Media Library. Save Draft or Publish to update.' });
        }}
      />
    </div>
  );
};

export default HomepageSectionEditorPage;
