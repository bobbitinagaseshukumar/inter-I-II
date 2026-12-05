import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  Image as ImageIcon,
  Layers,
  Monitor,
  Plus,
  RotateCcw,
  Smartphone,
  Tablet,
  Trash2,
  XCircle,
} from 'lucide-react';
import apiClient from '../../../../../api/client';
import HomepageSectionRenderer from '../../../../../components/homepage/HomepageSectionRenderer';
import { resolveMediaUrl } from '../../../../../components/media/mediaUtils';

const CUSTOM_BLOCK_TEMPLATES = [
  { block_type: 'heading', label: 'Heading Block', defaultContent: { eyebrow: 'Highlight', text: 'New Heading' } },
  { block_type: 'paragraph', label: 'Paragraph Block', defaultContent: { text: 'Enter detailed paragraph copy here.' } },
  { block_type: 'image', label: 'Image Block', defaultContent: { imageUrl: '', caption: '' } },
  { block_type: 'image_text', label: 'Image & Text Block', defaultContent: { heading: 'Side-by-Side Spotlight', text: 'Describe this institutional highlight.', imageUrl: '', imagePosition: 'left', ctaLabel: 'Explore', ctaUrl: '/admissions' } },
  { block_type: 'button', label: 'Button Block', defaultContent: { label: 'Apply Online Now', url: '/admissions/apply' } },
  { block_type: 'statistics', label: 'Statistics Block', defaultContent: { items: [{ label: 'Pass Percentage', value: '98%' }] } },
  { block_type: 'card_grid', label: 'Card Grid', defaultContent: { items: [{ title: 'Card Title', description: 'Short card description.', url: '/admissions' }] } },
  { block_type: 'feature_grid', label: 'Feature Grid', defaultContent: { items: [{ title: 'Feature Highlight', description: 'Student benefit overview.' }] } },
  { block_type: 'gallery', label: 'Gallery Block', defaultContent: { images: [] } },
  { block_type: 'video_embed', label: 'Video Embed (YouTube/Vimeo)', defaultContent: { videoUrl: '', title: 'Campus Tour Video', caption: '' } },
  { block_type: 'download_list', label: 'Download List', defaultContent: { items: [] } },
  { block_type: 'link_list', label: 'Link List', defaultContent: { items: [{ label: 'Admissions Portal', url: '/admissions' }] } },
  { block_type: 'quote', label: 'Quote Block', defaultContent: { quote: 'Education builds character and opportunity.', author: 'Institutional Leadership' } },
  { block_type: 'faq', label: 'FAQ Block', defaultContent: { items: [{ question: 'Sample Question?', answer: 'Clear concise answer.' }] } },
  { block_type: 'announcement_list', label: 'Announcement List', defaultContent: { limit: 4 } },
  { block_type: 'event_list', label: 'Event List', defaultContent: { limit: 4 } },
  { block_type: 'divider', label: 'Divider', defaultContent: {} },
  { block_type: 'spacer', label: 'Spacer', defaultContent: { height: 'md' } },
];

const LAYOUT_OPTIONS_BY_TYPE = {
  principal_message: ['split_left', 'split_right', 'centered', 'quote_spotlight'],
  chairman_message: ['split_left', 'split_right', 'centered', 'quote_spotlight'],
  vision_mission: ['three_column', 'horizontal', 'icon_grid', 'text_focused'],
  student_features: ['split', 'grid'],
  branches: ['grid', 'two_column', 'carousel'],
  faculty_highlights: ['grid', 'carousel'],
  gallery: ['grid', 'masonry', 'carousel'],
  events: ['grid', 'carousel', 'list'],
  portal_quick_links: ['grid', 'list'],
  faq: ['accordion', 'list'],
  reviews: ['grid', 'carousel'],
};

export const ExpandedSectionControls = ({
  sectionKey,
  section,
  cfg,
  setSec,
  setCfg,
  settingsForm,
  setGlobal,
  sources,
  setMediaModal,
  onNotice,
  reloadParent,
}) => {
  const sType = section?.section_type || sectionKey;
  const [faqs, setFaqs] = useState([]);
  const [faqDraft, setFaqDraft] = useState({ category: 'Admissions', question: '', answer_html: '', link_url: '', is_featured: false });
  const [subscribersData, setSubscribersData] = useState({ subscribers: [], activeCount: 0, emailConfigured: false });
  const [newBlockType, setNewBlockType] = useState('heading');

  const loadExtraAdmin = useCallback(async () => {
    try {
      if (sType === 'faq') {
        const res = await apiClient.get('/cms/faqs');
        setFaqs(res?.data || []);
      } else if (sType === 'newsletter') {
        const res = await apiClient.get('/cms/newsletter/subscribers');
        setSubscribersData(res?.data || { subscribers: [], activeCount: 0, emailConfigured: false });
      }
    } catch {
      // Non-chairman roles may have read-only constraints on subscribers
    }
  }, [sType]);

  useEffect(() => {
    loadExtraAdmin();
  }, [loadExtraAdmin]);

  const layoutChoices = LAYOUT_OPTIONS_BY_TYPE[sType];

  const moveArrayItem = (field, idx, dir) => {
    const arr = [...(Array.isArray(cfg[field]) ? cfg[field] : [])];
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return;
    const [moved] = arr.splice(idx, 1);
    arr.splice(target, 0, moved);
    setCfg({ [field]: arr });
  };

  return (
    <div className="space-y-6">
      {layoutChoices && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-xs font-bold text-slate-900">Section Layout Preset</h3>
            <p className="text-[11px] text-slate-500">Switch how this section arranges cards, images, and typography across viewports.</p>
          </div>
          <select
            value={section?.layout_style || layoutChoices[0]}
            onChange={(e) => setSec({ layout_style: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
          >
            {layoutChoices.map((l) => (
              <option key={l} value={l}>
                {l.replace(/_/g, ' ').toUpperCase()}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 1 & 2: PRINCIPAL MESSAGE & CHAIRMAN MESSAGE */}
      {(sType === 'principal_message' || sType === 'chairman_message') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">
            {sType === 'principal_message' ? "Principal's Desk Configuration" : "Chairman's Message Configuration"}
          </h2>

          {sType === 'principal_message' && Array.isArray(sources?.faculty) && sources.faculty.length > 0 && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-3">
              <span className="font-semibold text-slate-700">Populate from existing Faculty/Leadership record:</span>
              <select
                value=""
                onChange={(e) => {
                  const fac = sources.faculty.find((f) => String(f.id) === e.target.value);
                  if (fac) {
                    setCfg({
                      faculty_id: fac.id,
                      name: `${fac.first_name} ${fac.last_name}`,
                      designation: fac.designation || 'Principal',
                      photoUrl: fac.profile_photo_url || cfg.photoUrl,
                    });
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              >
                <option value="">-- Choose Faculty / Leader Record --</option>
                {sources.faculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.first_name} {f.last_name} ({f.designation})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Full Name</label>
              <input
                value={cfg.name || ''}
                onChange={(e) => setCfg({ name: e.target.value })}
                placeholder={sType === 'principal_message' ? settingsForm.principal_name : settingsForm.chairman_name}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Official Designation</label>
              <input
                value={cfg.designation || ''}
                onChange={(e) => setCfg({ designation: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Read More Button Label</label>
              <input value={cfg.readMoreLabel || ''} onChange={(e) => setCfg({ readMoreLabel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Read More Link Destination</label>
              <input value={cfg.readMoreUrl || '/about/leadership'} onChange={(e) => setCfg({ readMoreUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono" />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Complete Leadership Message</label>
            <textarea
              rows={5}
              value={cfg.message || ''}
              onChange={(e) => setCfg({ message: e.target.value })}
              placeholder="Write the full leadership message displayed publicly on the homepage..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {cfg.photoUrl && <img src={resolveMediaUrl(cfg.photoUrl)} alt="Portrait" className="w-14 h-14 rounded-lg object-cover border" />}
                <div className="min-w-0">
                  <div className="font-bold text-slate-800">Portrait Photograph</div>
                  <div className="text-[11px] text-slate-500 truncate">{cfg.photoUrl || 'Not selected'}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMediaModal({ fieldKey: 'photoUrl', onApply: (picked) => setCfg({ photoUrl: picked.image_url, photoMedia: picked.media }) })}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold shrink-0"
              >
                Pick / Crop
              </button>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {cfg.signatureUrl && <img src={resolveMediaUrl(cfg.signatureUrl)} alt="Signature" className="w-14 h-10 object-contain border bg-slate-50" />}
                <div className="min-w-0">
                  <div className="font-bold text-slate-800">Optional Signature Image</div>
                  <div className="text-[11px] text-slate-500 truncate">{cfg.signatureUrl || 'None'}</div>
                </div>
              </div>
              <div className="flex gap-1.5">
                {cfg.signatureUrl && (
                  <button type="button" onClick={() => setCfg({ signatureUrl: '', signatureMedia: null })} className="px-2 py-1.5 rounded-lg border text-rose-700">
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMediaModal({ fieldKey: 'signatureUrl', onApply: (picked) => setCfg({ signatureUrl: picked.image_url, signatureMedia: picked.media }) })}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold"
                >
                  Select
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3: VISION, MISSION & CORE VALUES */}
      {sType === 'vision_mission' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <h2 className="text-sm font-bold text-slate-900">Vision, Mission & Core Values Editor</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 space-y-2.5">
              <div className="font-bold text-slate-800">Vision Block</div>
              <input placeholder="Vision Heading" value={cfg.visionHeading || 'Our Vision'} onChange={(e) => setCfg({ visionHeading: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              <textarea rows={3} placeholder="Vision statement..." value={cfg.visionDescription || settingsForm.vision_text || ''} onChange={(e) => setCfg({ visionDescription: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              <button type="button" onClick={() => setMediaModal({ fieldKey: 'visionImageUrl', onApply: (p) => setCfg({ visionImageUrl: p.image_url, visionImageMedia: p.media }) })} className="px-3 py-1 rounded border text-[11px] font-semibold">
                {cfg.visionImageUrl ? 'Change Vision Icon/Image' : 'Optional Vision Icon/Image'}
              </button>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 space-y-2.5">
              <div className="font-bold text-slate-800">Mission Block</div>
              <input placeholder="Mission Heading" value={cfg.missionHeading || 'Our Mission'} onChange={(e) => setCfg({ missionHeading: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              <textarea rows={3} placeholder="Mission statement..." value={cfg.missionDescription || settingsForm.mission_text || ''} onChange={(e) => setCfg({ missionDescription: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              <button type="button" onClick={() => setMediaModal({ fieldKey: 'missionImageUrl', onApply: (p) => setCfg({ missionImageUrl: p.image_url, missionImageMedia: p.media }) })} className="px-3 py-1 rounded border text-[11px] font-semibold">
                {cfg.missionImageUrl ? 'Change Mission Icon/Image' : 'Optional Mission Icon/Image'}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800">Core Values Cards</h3>
              <button
                type="button"
                onClick={() => setCfg({ values: [...(cfg.values || []), { title: 'New Value', description: '', icon: 'ShieldCheck', isVisible: true }] })}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Core Value
              </button>
            </div>
            {(cfg.values || []).map((val, idx) => (
              <div key={idx} className="p-3 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                <input
                  value={val.title || ''}
                  onChange={(e) => {
                    const arr = [...cfg.values];
                    arr[idx] = { ...val, title: e.target.value };
                    setCfg({ values: arr });
                  }}
                  placeholder="Title"
                  className="md:col-span-3 px-2.5 py-1.5 rounded border"
                />
                <input
                  value={val.description || ''}
                  onChange={(e) => {
                    const arr = [...cfg.values];
                    arr[idx] = { ...val, description: e.target.value };
                    setCfg({ values: arr });
                  }}
                  placeholder="Description"
                  className="md:col-span-5 px-2.5 py-1.5 rounded border"
                />
                <select
                  value={val.icon || 'ShieldCheck'}
                  onChange={(e) => {
                    const arr = [...cfg.values];
                    arr[idx] = { ...val, icon: e.target.value };
                    setCfg({ values: arr });
                  }}
                  className="md:col-span-2 px-2 py-1.5 rounded border bg-white"
                >
                  {['ShieldCheck', 'Users', 'FlaskConical', 'Target', 'BookOpen', 'Compass', 'Sparkles'].map((ic) => (
                    <option key={ic} value={ic}>{ic}</option>
                  ))}
                </select>
                <div className="md:col-span-2 flex justify-end gap-1">
                  <button type="button" onClick={() => moveArrayItem('values', idx, -1)} className="p-1 border rounded"><ArrowUp className="w-3 h-3" /></button>
                  <button type="button" onClick={() => moveArrayItem('values', idx, 1)} className="p-1 border rounded"><ArrowDown className="w-3 h-3" /></button>
                  <button
                    type="button"
                    onClick={() => {
                      const arr = [...cfg.values];
                      arr[idx] = { ...val, isVisible: val.isVisible === false };
                      setCfg({ values: arr });
                    }}
                    className="p-1 border rounded"
                  >
                    {val.isVisible !== false ? <Eye className="w-3 h-3 text-emerald-600" /> : <EyeOff className="w-3 h-3 text-slate-400" />}
                  </button>
                  <button type="button" onClick={() => setCfg({ values: cfg.values.filter((_, i) => i !== idx) })} className="p-1 border rounded text-rose-600">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5: BRANCHES SELECTOR */}
      {sType === 'branches' && Array.isArray(sources?.branches) && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Displayed Academic Branches & Streams</h2>
          <p className="text-[11px] text-slate-500">Select which active branches appear on the homepage and control display order (leave all unchecked to display all public branches).</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {sources.branches.map((br) => {
              const selectedIds = Array.isArray(cfg.selectedBranchIds) ? cfg.selectedBranchIds : [];
              const checked = selectedIds.includes(br.id);
              return (
                <label key={br.id} className="p-3 rounded-xl border border-slate-200 flex items-center gap-2.5 cursor-pointer hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = e.target.checked ? [...selectedIds, br.id] : selectedIds.filter((x) => x !== br.id);
                      setCfg({ selectedBranchIds: next });
                    }}
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{br.display_name || br.name} ({br.code})</div>
                    <div className="text-[11px] text-slate-500">{br.seat_capacity || 60} Seats</div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* 6: FACULTY SPOTLIGHT CURATION */}
      {sType === 'faculty_highlights' && Array.isArray(sources?.faculty) && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Select Spotlight Faculty Members</h2>
          <p className="text-[11px] text-slate-500">Uses existing public Faculty Directory profiles only (never exposes private HR contact details).</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {sources.faculty.filter((f) => f.is_public_visible !== false).map((f) => {
              const selectedIds = Array.isArray(cfg.selectedFacultyIds) ? cfg.selectedFacultyIds : [];
              const checked = selectedIds.includes(f.id);
              return (
                <label key={f.id} className="p-3 rounded-xl border border-slate-200 flex items-center gap-2.5 cursor-pointer hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = e.target.checked ? [...selectedIds, f.id] : selectedIds.filter((x) => x !== f.id);
                      setCfg({ selectedFacultyIds: next });
                    }}
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{f.first_name} {f.last_name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{f.designation}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* 9: CAMPUS PHOTO GALLERY CURATION */}
      {sType === 'gallery' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Curated Homepage Photo Gallery</h2>
              <p className="text-[11px] text-slate-500">Pick approved photos from Media Library, customize categories, event names, and order (or leave empty to auto-pull published Gallery Albums).</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setMediaModal({
                  fieldKey: 'galleryPhoto',
                  onApply: (picked) =>
                    setCfg({
                      photos: [
                        ...(cfg.photos || []),
                        {
                          caption: picked.media?.title || 'Campus Highlight',
                          category: picked.media?.category || 'Campus',
                          eventName: '',
                          academicYear: '2026-27',
                          imageUrl: picked.image_url,
                          imageMedia: picked.media,
                          isVisible: true,
                        },
                      ],
                    }),
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Photo from Media Library
            </button>
          </div>
          {(cfg.photos || []).map((ph, idx) => (
            <div key={idx} className="p-3 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              <img src={resolveMediaUrl(ph.imageUrl)} alt={ph.caption} className="w-12 h-12 rounded object-cover md:col-span-1 border" />
              <input value={ph.caption || ''} onChange={(e) => { const a = [...cfg.photos]; a[idx] = { ...ph, caption: e.target.value }; setCfg({ photos: a }); }} placeholder="Caption" className="md:col-span-3 px-2 py-1.5 rounded border" />
              <input value={ph.category || ''} onChange={(e) => { const a = [...cfg.photos]; a[idx] = { ...ph, category: e.target.value }; setCfg({ photos: a }); }} placeholder="Category" className="md:col-span-2 px-2 py-1.5 rounded border" />
              <input value={ph.eventName || ''} onChange={(e) => { const a = [...cfg.photos]; a[idx] = { ...ph, eventName: e.target.value }; setCfg({ photos: a }); }} placeholder="Event Name" className="md:col-span-3 px-2 py-1.5 rounded border" />
              <div className="md:col-span-3 flex justify-end gap-1">
                <button type="button" onClick={() => moveArrayItem('photos', idx, -1)} className="p-1 border rounded"><ArrowUp className="w-3 h-3" /></button>
                <button type="button" onClick={() => moveArrayItem('photos', idx, 1)} className="p-1 border rounded"><ArrowDown className="w-3 h-3" /></button>
                <button type="button" onClick={() => { const a = [...cfg.photos]; a[idx] = { ...ph, isVisible: ph.isVisible === false }; setCfg({ photos: a }); }} className="p-1 border rounded">
                  {ph.isVisible !== false ? <Eye className="w-3 h-3 text-emerald-600" /> : <EyeOff className="w-3 h-3" />}
                </button>
                <button type="button" onClick={() => setCfg({ photos: cfg.photos.filter((_, i) => i !== idx) })} className="p-1 border rounded text-rose-600"><Trash2 className="w-3 h-3" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 11: ACADEMIC CALENDAR DATES */}
      {sType === 'calendar' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Homepage Public Academic Dates</h2>
              <p className="text-[11px] text-slate-500">Combines automatically with public `academic_calendar_events` records while blocking private faculty/student schedules.</p>
            </div>
            <button
              type="button"
              onClick={() => setCfg({ dates: [...(cfg.dates || []), { title: 'Admissions Deadline', dateLabel: 'June 15, 2026', category: 'Admissions', description: '', isVisible: true }] })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Important Date
            </button>
          </div>
          {(cfg.dates || []).map((dt, idx) => (
            <div key={idx} className="p-3 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              <input value={dt.title || ''} onChange={(e) => { const a = [...cfg.dates]; a[idx] = { ...dt, title: e.target.value }; setCfg({ dates: a }); }} placeholder="Title" className="md:col-span-4 px-2 py-1.5 rounded border" />
              <input value={dt.dateLabel || ''} onChange={(e) => { const a = [...cfg.dates]; a[idx] = { ...dt, dateLabel: e.target.value }; setCfg({ dates: a }); }} placeholder="Date / Range" className="md:col-span-3 px-2 py-1.5 rounded border" />
              <input value={dt.category || ''} onChange={(e) => { const a = [...cfg.dates]; a[idx] = { ...dt, category: e.target.value }; setCfg({ dates: a }); }} placeholder="Category" className="md:col-span-3 px-2 py-1.5 rounded border" />
              <button type="button" onClick={() => setCfg({ dates: cfg.dates.filter((_, i) => i !== idx) })} className="md:col-span-2 p-1.5 border rounded text-rose-600 font-semibold">Remove</button>
            </div>
          ))}
        </div>
      )}

      {/* 14: PORTAL QUICK LINKS */}
      {sType === 'portal_quick_links' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Parent & Student Portal Links</h2>
            <button
              type="button"
              onClick={() => setCfg({ links: [...(cfg.links || []), { label: 'Quick Resource', url: '/admissions', icon: 'GraduationCap', description: '', isVisible: true }] })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Quick Link
            </button>
          </div>
          {(cfg.links || []).map((lnk, idx) => (
            <div key={idx} className="p-3 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              <input value={lnk.label || ''} onChange={(e) => { const a = [...cfg.links]; a[idx] = { ...lnk, label: e.target.value }; setCfg({ links: a }); }} placeholder="Link Label" className="md:col-span-3 px-2 py-1.5 rounded border" />
              <input value={lnk.url || ''} onChange={(e) => { const a = [...cfg.links]; a[idx] = { ...lnk, url: e.target.value }; setCfg({ links: a }); }} placeholder="/login" className="md:col-span-3 px-2 py-1.5 rounded border font-mono" />
              <input value={lnk.description || ''} onChange={(e) => { const a = [...cfg.links]; a[idx] = { ...lnk, description: e.target.value }; setCfg({ links: a }); }} placeholder="Short description" className="md:col-span-4 px-2 py-1.5 rounded border" />
              <div className="md:col-span-2 flex justify-end gap-1">
                <button type="button" onClick={() => moveArrayItem('links', idx, -1)} className="p-1 border rounded"><ArrowUp className="w-3 h-3" /></button>
                <button type="button" onClick={() => moveArrayItem('links', idx, 1)} className="p-1 border rounded"><ArrowDown className="w-3 h-3" /></button>
                <button type="button" onClick={() => setCfg({ links: cfg.links.filter((_, i) => i !== idx) })} className="p-1 border rounded text-rose-600"><Trash2 className="w-3 h-3" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 15: FAQ DATABASE MANAGER */}
      {sType === 'faq' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <h2 className="text-sm font-bold text-slate-900">Frequently Asked Questions Manager</h2>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select value={faqDraft.category} onChange={(e) => setFaqDraft({ ...faqDraft, category: e.target.value })} className="px-3 py-2 rounded-lg border bg-white">
                {['Admissions', 'Academics', 'Examinations', 'Fees', 'Campus Facilities', 'Student Services', 'Parent Information'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input placeholder="Internal Link URL (optional)" value={faqDraft.link_url} onChange={(e) => setFaqDraft({ ...faqDraft, link_url: e.target.value })} className="px-3 py-2 rounded-lg border font-mono" />
              <label className="inline-flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={faqDraft.is_featured} onChange={(e) => setFaqDraft({ ...faqDraft, is_featured: e.target.checked })} />
                Feature on Homepage
              </label>
            </div>
            <input placeholder="Question *" value={faqDraft.question} onChange={(e) => setFaqDraft({ ...faqDraft, question: e.target.value })} className="w-full px-3 py-2 rounded-lg border" />
            <textarea rows={2} placeholder="Answer (HTML & plain text safely sanitized) *" value={faqDraft.answer_html} onChange={(e) => setFaqDraft({ ...faqDraft, answer_html: e.target.value })} className="w-full px-3 py-2 rounded-lg border" />
            <button
              type="button"
              onClick={async () => {
                try {
                  await apiClient.post('/cms/faqs', faqDraft);
                  setFaqDraft({ category: 'Admissions', question: '', answer_html: '', link_url: '', is_featured: false });
                  onNotice?.({ type: 'success', message: 'FAQ published cleanly.' });
                  await loadExtraAdmin();
                  reloadParent?.();
                } catch (err) {
                  onNotice?.({ type: 'error', message: err?.message || 'Failed to save FAQ' });
                }
              }}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold"
            >
              Add FAQ Entry
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {faqs.map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-blue-700">{f.category}</span>
                  <div className="font-bold text-slate-900">{f.question}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiClient.delete(`/cms/faqs/${f.id}`);
                    await loadExtraAdmin();
                  }}
                  className="text-rose-600 p-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 17: REVIEWS / TESTIMONIALS MODERATION */}
      {sType === 'reviews' && Array.isArray(sources?.reviews) && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Consent-Based Testimonial Approval Queue</h2>
          <div className="divide-y divide-slate-100">
            {sources.reviews.map((rev) => (
              <div key={rev.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="max-w-xl">
                  <div className="font-bold text-slate-900">
                    {rev.author_name} ({rev.affiliation_type}) —{' '}
                    <span className={rev.status === 'approved' ? 'text-emerald-700' : rev.status === 'rejected' ? 'text-rose-600' : 'text-amber-700'}>
                      {rev.status}
                    </span>
                  </div>
                  <p className="text-slate-600">&ldquo;{rev.review_text}&rdquo;</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.patch(`/cms/reviews/${rev.id}/status`, { status: 'approved' });
                      reloadParent?.();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.patch(`/cms/reviews/${rev.id}/status`, { status: 'rejected' });
                      reloadParent?.();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 text-rose-700 font-semibold"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 18: NEWSLETTER SUBSCRIBERS */}
      {sType === 'newsletter' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Newsletter & Updates Configuration</h2>
              <p className="text-[11px] text-slate-500">
                Email delivery adapter: {subscribersData.emailConfigured ? 'Brevo API Connected' : 'Consent stored in DB cleanly (Brevo SMTP/API optional)'} • Active Subscribers: {subscribersData.activeCount}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input placeholder="Subscribe Button Label" value={cfg.buttonLabel || 'Subscribe'} onChange={(e) => setCfg({ buttonLabel: e.target.value })} className="px-3 py-2 rounded-lg border" />
            <input placeholder="Privacy Notice" value={cfg.privacyNotice || ''} onChange={(e) => setCfg({ privacyNotice: e.target.value })} className="px-3 py-2 rounded-lg border" />
          </div>
          {subscribersData.subscribers?.length > 0 && (
            <div className="max-h-60 overflow-y-auto border rounded-xl divide-y divide-slate-100">
              {subscribersData.subscribers.map((sub) => (
                <div key={sub.id} className="px-3 py-2 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono font-semibold text-slate-800">{sub.email}</span>
                    <span className="ml-2 text-[10px] uppercase text-slate-500">{sub.status}</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.delete(`/cms/newsletter/subscribers/${sub.id}`);
                      await loadExtraAdmin();
                    }}
                    className="text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 19: FINAL ADMISSION INFORMATION CAMPAIGN SELECTOR */}
      {sType === 'admission_info' && Array.isArray(sources?.campaigns) && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Approved Admission Campaign Link</h2>
          <select
            value={cfg.selectedCampaignId || ''}
            onChange={(e) => setCfg({ selectedCampaignId: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border bg-white"
          >
            <option value="">Auto-select latest open public campaign</option>
            {sources.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.status})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 20: CUSTOM HOMEPAGE 18-BLOCK SECTION BUILDER */}
      {(sType === 'custom' || sType.startsWith('custom')) && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Custom Homepage Section Block Builder (18 Safe Blocks)</h2>
              <p className="text-[11px] text-slate-500">Combine validated content blocks safely without touching React source files or deployments.</p>
            </div>
            <div className="flex items-center gap-2">
              <select value={newBlockType} onChange={(e) => setNewBlockType(e.target.value)} className="px-3 py-1.5 rounded-lg border bg-white text-xs font-semibold">
                {CUSTOM_BLOCK_TEMPLATES.map((t) => (
                  <option key={t.block_type} value={t.block_type}>{t.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const tmpl = CUSTOM_BLOCK_TEMPLATES.find((t) => t.block_type === newBlockType);
                  const nextBlocks = [
                    ...(Array.isArray(cfg.blocks) ? cfg.blocks : []),
                    {
                      id: `blk-${Date.now().toString(36)}`,
                      block_type: newBlockType,
                      content: { ...(tmpl?.defaultContent || {}) },
                      style: {},
                      display_order: (cfg.blocks?.length || 0) + 1,
                      is_visible: true,
                    },
                  ];
                  setCfg({ blocks: nextBlocks });
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Block
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {(cfg.blocks || []).map((blk, idx) => {
              const updateBlkContent = (patch) => {
                const next = [...cfg.blocks];
                next[idx] = { ...blk, content: { ...(blk.content || {}), ...patch } };
                setCfg({ blocks: next });
              };
              return (
                <div key={blk.id || idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5 text-blue-600" />
                      <span className="font-mono font-bold text-slate-900 uppercase text-[11px]">{blk.block_type}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => moveArrayItem('blocks', idx, -1)} className="p-1 border rounded bg-white"><ArrowUp className="w-3 h-3" /></button>
                      <button type="button" onClick={() => moveArrayItem('blocks', idx, 1)} className="p-1 border rounded bg-white"><ArrowDown className="w-3 h-3" /></button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...cfg.blocks];
                          next[idx] = { ...blk, is_visible: blk.is_visible === false };
                          setCfg({ blocks: next });
                        }}
                        className="p-1 border rounded bg-white"
                      >
                        {blk.is_visible !== false ? <Eye className="w-3 h-3 text-emerald-600" /> : <EyeOff className="w-3 h-3 text-slate-400" />}
                      </button>
                      <button type="button" onClick={() => setCfg({ blocks: cfg.blocks.filter((_, i) => i !== idx) })} className="p-1 border rounded bg-white text-rose-600">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {(blk.block_type === 'heading' || blk.block_type === 'image_text') && (
                    <input value={blk.content?.text || blk.content?.heading || ''} onChange={(e) => updateBlkContent({ text: e.target.value, heading: e.target.value })} placeholder="Heading text" className="w-full px-3 py-1.5 rounded border bg-white" />
                  )}
                  {(blk.block_type === 'paragraph' || blk.block_type === 'quote') && (
                    <textarea rows={2} value={blk.content?.text || blk.content?.quote || ''} onChange={(e) => updateBlkContent(blk.block_type === 'quote' ? { quote: e.target.value } : { text: e.target.value })} placeholder="Copy / quote" className="w-full px-3 py-1.5 rounded border bg-white" />
                  )}
                  {blk.block_type === 'quote' && (
                    <input value={blk.content?.author || ''} onChange={(e) => updateBlkContent({ author: e.target.value })} placeholder="Quote author" className="w-full px-3 py-1.5 rounded border bg-white" />
                  )}
                  {blk.block_type === 'button' && (
                    <div className="grid grid-cols-2 gap-2">
                      <input value={blk.content?.label || ''} onChange={(e) => updateBlkContent({ label: e.target.value })} placeholder="Button Label" className="px-3 py-1.5 rounded border bg-white" />
                      <input value={blk.content?.url || ''} onChange={(e) => updateBlkContent({ url: e.target.value })} placeholder="/admissions" className="px-3 py-1.5 rounded border bg-white font-mono" />
                    </div>
                  )}
                  {(blk.block_type === 'image' || blk.block_type === 'image_text') && (
                    <div className="flex items-center gap-2">
                      <input value={blk.content?.imageUrl || ''} onChange={(e) => updateBlkContent({ imageUrl: e.target.value })} placeholder="Image URL" className="flex-1 px-3 py-1.5 rounded border bg-white font-mono" />
                      <button type="button" onClick={() => setMediaModal({ fieldKey: `block_${idx}`, onApply: (p) => updateBlkContent({ imageUrl: p.image_url, imageMedia: p.media }) })} className="px-3 py-1.5 rounded border bg-white font-semibold">Pick Image</button>
                    </div>
                  )}
                  {blk.block_type === 'video_embed' && (
                    <input value={blk.content?.videoUrl || ''} onChange={(e) => updateBlkContent({ videoUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=... or Vimeo URL" className="w-full px-3 py-1.5 rounded border bg-white font-mono" />
                  )}
                  {(blk.block_type === 'card_grid' || blk.block_type === 'feature_grid' || blk.block_type === 'statistics' || blk.block_type === 'link_list' || blk.block_type === 'faq') && (
                    <div className="space-y-2">
                      {(blk.content?.items || []).map((sub, sIdx) => (
                        <div key={sIdx} className="grid grid-cols-3 gap-2">
                          <input value={sub.title || sub.label || sub.question || ''} onChange={(e) => { const arr = [...blk.content.items]; arr[sIdx] = { ...sub, title: e.target.value, label: e.target.value, question: e.target.value }; updateBlkContent({ items: arr }); }} placeholder="Title / Label" className="px-2 py-1 rounded border bg-white" />
                          <input value={sub.description || sub.value || sub.answer || ''} onChange={(e) => { const arr = [...blk.content.items]; arr[sIdx] = { ...sub, description: e.target.value, value: e.target.value, answer: e.target.value }; updateBlkContent({ items: arr }); }} placeholder="Value / Description" className="px-2 py-1 rounded border bg-white" />
                          <button type="button" onClick={() => updateBlkContent({ items: blk.content.items.filter((_, i) => i !== sIdx) })} className="px-2 py-1 rounded border bg-white text-rose-600">Remove</button>
                        </div>
                      ))}
                      <button type="button" onClick={() => updateBlkContent({ items: [...(blk.content?.items || []), { title: 'Item', description: 'Details', url: '/admissions' }] })} className="text-[11px] font-semibold text-blue-700">+ Add Item</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const SectionAppearanceAndPreview = ({
  section,
  styleCfg,
  setStyle,
  setMediaModal,
  draftState,
  onRestoreRevision,
}) => {
  const [viewport, setViewport] = useState('desktop');
  const [revisions, setRevisions] = useState([]);
  const [showRevisions, setShowRevisions] = useState(false);

  const loadRevs = async () => {
    if (!section?.section_key) return;
    try {
      const res = await apiClient.get(`/cms/homepage-sections/${section.section_key}/revisions`);
      setRevisions(res?.data?.revisions || []);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Independent Section Appearance Controls (Part 3 Section 21) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Independent Section Appearance, Typography & Spacing</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Background Color</label>
            <input type="text" placeholder="#FFFFFF" value={styleCfg.backgroundColor || ''} onChange={(e) => setStyle({ backgroundColor: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono" />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Heading Color</label>
            <input type="text" placeholder="#171717" value={styleCfg.headingColor || ''} onChange={(e) => setStyle({ headingColor: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono" />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Body Text Color</label>
            <input type="text" placeholder="#626A73" value={styleCfg.textColor || ''} onChange={(e) => setStyle({ textColor: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono" />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Accent Color</label>
            <input type="text" placeholder="#2563EB" value={styleCfg.accentColor || ''} onChange={(e) => setStyle({ accentColor: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono" />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Approved Font Family</label>
            <select value={styleCfg.fontFamily || ''} onChange={(e) => setStyle({ fontFamily: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Global Theme Default</option>
              <option value="Inter, sans-serif">Inter</option>
              <option value="'Plus Jakarta Sans', sans-serif">Plus Jakarta Sans</option>
              <option value="Poppins, sans-serif">Poppins</option>
              <option value="Merriweather, serif">Merriweather</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Heading Size</label>
            <select value={styleCfg.headingSize || ''} onChange={(e) => setStyle({ headingSize: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Default</option>
              <option value="sm">Compact</option>
              <option value="lg">Large Display</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Section Padding</label>
            <select value={styleCfg.paddingPreset || 'standard'} onChange={(e) => setStyle({ paddingPreset: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="compact">Compact</option>
              <option value="standard">Standard</option>
              <option value="spacious">Spacious</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Content Width</label>
            <select value={styleCfg.contentWidth || 'standard'} onChange={(e) => setStyle({ contentWidth: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="narrow">Narrow (960px)</option>
              <option value="standard">Standard (1280px)</option>
              <option value="wide">Wide (1440px)</option>
              <option value="full">Full Width</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Text Alignment</label>
            <select value={styleCfg.textAlign || 'left'} onChange={(e) => setStyle({ textAlign: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Card Radius</label>
            <select value={styleCfg.cardRadius || ''} onChange={(e) => setStyle({ cardRadius: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Global Default</option>
              <option value="6px">Sharp (6px)</option>
              <option value="12px">Rounded (12px)</option>
              <option value="20px">Soft Pill (20px)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold text-slate-700 block mb-1">Background Image + Overlay</label>
            <div className="flex gap-2">
              <input value={styleCfg.backgroundImage || ''} onChange={(e) => setStyle({ backgroundImage: e.target.value })} placeholder="Optional section background URL" className="flex-1 px-3 py-2 rounded-lg border border-slate-200 font-mono" />
              <button type="button" onClick={() => setMediaModal({ fieldKey: 'backgroundImage', onApply: (p) => setStyle({ backgroundImage: p.image_url }) })} className="px-3 py-2 rounded-lg border font-semibold">
                <ImageIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Section Preview across Desktop / Tablet / Mobile (Part 3 Section 24) */}
      {section && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Section-Specific Live Preview</h2>
              <p className="text-[11px] text-slate-500">Uses the exact public homepage component rules across responsive breakpoints.</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => setViewport('desktop')} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${viewport === 'desktop' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
                <Monitor className="w-3.5 h-3.5" /> Desktop
              </button>
              <button type="button" onClick={() => setViewport('tablet')} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${viewport === 'tablet' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
                <Tablet className="w-3.5 h-3.5" /> Tablet
              </button>
              <button type="button" onClick={() => setViewport('mobile')} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${viewport === 'mobile' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
                <Smartphone className="w-3.5 h-3.5" /> Mobile
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRevisions(!showRevisions);
                  if (!showRevisions) loadRevs();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold text-slate-700 ml-2"
              >
                <History className="w-3.5 h-3.5" /> Revisions
              </button>
            </div>
          </div>

          {showRevisions && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 max-h-48 overflow-y-auto">
              {revisions.length === 0 ? (
                <p className="text-xs text-slate-500">No saved revisions yet for this section.</p>
              ) : (
                revisions.map((r) => (
                  <div key={r.id} className="flex items-center justify-between text-xs py-1">
                    <span>Version v{r.version_number} • By {r.changed_by_name} • {new Date(r.changed_at).toLocaleString()}</span>
                    <button type="button" onClick={() => onRestoreRevision?.(r.id)} className="inline-flex items-center gap-1 px-2 py-1 rounded border bg-white font-semibold">
                      <RotateCcw className="w-3 h-3" /> Restore to Draft
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="border border-slate-200 rounded-xl bg-slate-100 p-3 overflow-x-auto">
            <div
              className="mx-auto bg-white shadow-sm overflow-hidden rounded-lg transition-all"
              style={{
                width: viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%',
              }}
            >
              <HomepageSectionRenderer
                section={section}
                visibleSections={[section]}
                bootstrap={draftState || {}}
                bundle={{}}
                liveSettings={draftState?.settings || {}}
                branches={draftState?.branches || []}
                isPreview={true}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
