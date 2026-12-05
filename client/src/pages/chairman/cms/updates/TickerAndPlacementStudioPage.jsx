import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Layers, Monitor, Save, Sliders, Smartphone, Tablet } from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import HomepageNewsTicker from '../../../../components/homepage/HomepageNewsTicker';

const PLACEMENT_SLOTS = [
  { id: 'above_navigation', label: 'Above Navigation Header', hint: 'Topmost institutional utility strip above college logo and links.' },
  { id: 'below_navigation', label: 'Below Navigation Header', hint: 'Right underneath sticky top navigation bar.' },
  { id: 'below_hero', label: 'Below Hero Section', hint: 'Prominent ribbon right beneath the Hero Campus Banner (Recommended).' },
  { id: 'between_stats_and_intro', label: 'Between Statistics and Introduction', hint: 'Separates key metrics from the About College narrative.' },
  { id: 'between_programs_and_facilities', label: 'Between Academic Programs and Facilities', hint: 'Highlights academic notices next to stream cards.' },
  { id: 'before_achievements', label: 'Before Achievements & Toppers', hint: 'Placed above verified achievers showcase.' },
  { id: 'before_admission_cta', label: 'Before Admission Call-to-Action', hint: 'Appears directly above the Admissions Open CTA.' },
  { id: 'above_footer', label: 'Above Footer', hint: 'Bottom summary bar right before the footer.' },
];

const DISPLAY_STYLES = [
  { id: 'ticker', label: 'Scrolling Horizontal Ticker' },
  { id: 'static_bar', label: 'Static Announcement Bar' },
  { id: 'breaking_banner', label: 'Breaking News Banner' },
  { id: 'compact_strip', label: 'Compact Notification Strip' },
  { id: 'featured_card', label: 'Featured Announcement Cards' },
  { id: 'carousel', label: 'Interactive Updates Carousel' },
  { id: 'recent_list', label: 'Recent Updates Multi-Card List' },
];

const SAMPLE_PREVIEW_ITEMS = [
  {
    id: 'preview-1',
    title: 'Sample Preview: Second-Year Examination Results Portal Notice',
    category: 'Results',
    priority: 'Important',
    is_pinned: true,
    action_button_text: 'Check Portal',
    published_at: new Date().toISOString(),
  },
  {
    id: 'preview-2',
    title: 'Sample Preview: Official Circular on Annual Science Exhibition Registration',
    category: 'Circular',
    priority: 'Normal',
    action_button_text: 'Details',
    published_at: new Date().toISOString(),
  },
];

export const TickerAndPlacementStudioPage = ({ mode = 'ticker' }) => {
  const [settings, setSettings] = useState(null);
  const [liveItems, setLiveItems] = useState([]);
  const [viewport, setViewport] = useState('desktop');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [setRes, itemsRes] = await Promise.all([
        apiClient.get('/homepage-updates/settings'),
        apiClient.get('/homepage-updates', { params: { status: 'published', limit: 12 } }),
      ]);
      setSettings(setRes?.data || null);
      setLiveItems(itemsRes?.data?.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load ticker studio.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await apiClient.patch('/homepage-updates/settings', settings);
      setSettings(res?.data || settings);
      setNotice({ type: 'success', message: 'Ticker layout, placement, and styles published live.' });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const previewItems = liveItems.length > 0 ? liveItems : SAMPLE_PREVIEW_ITEMS;

  const titleMap = {
    ticker: 'Homepage Ticker Configuration Studio',
    placement: 'Visual Homepage Updates Placement Editor',
    categories: 'Categories and Priority Rules',
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={titleMap[mode]}
        subtitle="Customize ticker style, homepage position, colors, width, height, font sizes, scrolling speed, and preview live across devices."
        actions={
          <button
            type="button"
            disabled={saving || !settings}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save & Apply Live'}
          </button>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {loading || !settings ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">Loading studio...</div>
      ) : (
        <div className="space-y-6 text-xs">
          {/* Placement Selector */}
          {(mode === 'placement' || mode === 'ticker') && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-blue-600" /> Homepage Placement Selector
                </h3>
                <label className="inline-flex items-center gap-2 font-bold text-slate-800">
                  <input type="checkbox" checked={settings.is_enabled !== false} onChange={(e) => setSettings((s) => ({ ...s, is_enabled: e.target.checked }))} />
                  <span>Show Updates Module on Public Homepage</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {PLACEMENT_SLOTS.map((slot) => {
                  const selected = settings.placement === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, placement: slot.id }))}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selected ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20' : 'border-slate-200 bg-slate-50 hover:bg-white'
                      }`}
                    >
                      <div className="font-bold text-slate-900">{slot.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{slot.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Style, Speed & Visibility Controls */}
          {mode !== 'categories' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-blue-600" /> Appearance, Width, Height & Behavior
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Display Style</label>
                  <select value={settings.display_type} onChange={(e) => setSettings((s) => ({ ...s, display_type: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold">
                    {DISPLAY_STYLES.map((st) => (
                      <option key={st.id} value={st.id}>{st.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Bar Section Heading</label>
                  <input value={settings.section_title || ''} onChange={(e) => setSettings((s) => ({ ...s, section_title: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Container Width</label>
                  <select value={settings.container_width || '1280px'} onChange={(e) => setSettings((s) => ({ ...s, container_width: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                    <option value="100%">Full Bleed (100%)</option>
                    <option value="1280px">Standard Max (1280px)</option>
                    <option value="1024px">Compact Centered (1024px)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Height / Padding</label>
                  <select value={settings.bar_height || 'normal'} onChange={(e) => setSettings((s) => ({ ...s, bar_height: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                    <option value="compact">Compact</option>
                    <option value="normal">Normal</option>
                    <option value="spacious">Spacious</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Background Color</label>
                  <div className="flex gap-2">
                    <input type="color" value={settings.background_color || '#183B56'} onChange={(e) => setSettings((s) => ({ ...s, background_color: e.target.value }))} className="h-9 w-11 rounded border border-slate-200" />
                    <input value={settings.background_color || ''} onChange={(e) => setSettings((s) => ({ ...s, background_color: e.target.value }))} className="flex-1 px-2 py-2 rounded-lg border border-slate-200 font-mono" />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Text Color</label>
                  <div className="flex gap-2">
                    <input type="color" value={settings.text_color || '#FFFFFF'} onChange={(e) => setSettings((s) => ({ ...s, text_color: e.target.value }))} className="h-9 w-11 rounded border border-slate-200" />
                    <input value={settings.text_color || ''} onChange={(e) => setSettings((s) => ({ ...s, text_color: e.target.value }))} className="flex-1 px-2 py-2 rounded-lg border border-slate-200 font-mono" />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Accent Color</label>
                  <div className="flex gap-2">
                    <input type="color" value={settings.accent_color || '#60A5FA'} onChange={(e) => setSettings((s) => ({ ...s, accent_color: e.target.value }))} className="h-9 w-11 rounded border border-slate-200" />
                    <input value={settings.accent_color || ''} onChange={(e) => setSettings((s) => ({ ...s, accent_color: e.target.value }))} className="flex-1 px-2 py-2 rounded-lg border border-slate-200 font-mono" />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Font Size & Max Items</label>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={settings.font_size || 'sm'} onChange={(e) => setSettings((s) => ({ ...s, font_size: e.target.value }))} className="px-2 py-2 rounded-lg border border-slate-200 bg-white">
                      <option value="xs">XS</option>
                      <option value="sm">SM</option>
                      <option value="base">Base</option>
                      <option value="lg">LG</option>
                    </select>
                    <input type="number" min={1} max={40} value={settings.maximum_items || 12} onChange={(e) => setSettings((s) => ({ ...s, maximum_items: Number(e.target.value) }))} className="px-2 py-2 rounded-lg border border-slate-200" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Scrolling Duration ({settings.scrolling_speed || 32}s per loop — lower is faster)
                  </label>
                  <input type="range" min={10} max={90} value={settings.scrolling_speed || 32} onChange={(e) => setSettings((s) => ({ ...s, scrolling_speed: Number(e.target.value) }))} className="w-full accent-blue-600" />
                </div>
                <div className="lg:col-span-2 flex flex-wrap items-center gap-4">
                  {[
                    { key: 'scrolling_enabled', label: 'Auto Scrolling' },
                    { key: 'pause_on_hover', label: 'Pause on Hover' },
                    { key: 'show_category', label: 'Show Categories' },
                    { key: 'show_date', label: 'Show Dates' },
                    { key: 'show_action_button', label: 'Show Action Buttons' },
                  ].map((t) => (
                    <label key={t.key} className="inline-flex items-center gap-1.5 font-semibold text-slate-800 cursor-pointer">
                      <input type="checkbox" checked={settings[t.key] !== false} onChange={(e) => setSettings((s) => ({ ...s, [t.key]: e.target.checked }))} />
                      <span>{t.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Categories & Priority Configuration */}
          {mode === 'categories' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Institutional Categories & Priority Levels</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(settings.allowed_categories || []).map((cat) => (
                  <div key={cat} className="p-3 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800">
                    {cat}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
                {[
                  { level: 'Normal', cls: 'bg-slate-100 text-slate-800', desc: 'Regular informational updates sorted by date.' },
                  { level: 'Important', cls: 'bg-blue-50 text-blue-800', desc: 'Highlighted notices & deadlines shown ahead of normal updates.' },
                  { level: 'Urgent', cls: 'bg-amber-50 text-amber-800', desc: 'Time-sensitive bulletins with warning emphasis.' },
                  { level: 'Emergency', cls: 'bg-rose-50 text-rose-800', desc: 'Chairman-authorized emergency alerts pinned first with live badge.' },
                ].map((p) => (
                  <div key={p.level} className={`p-3.5 rounded-xl border border-slate-200 ${p.cls}`}>
                    <div className="font-bold">{p.level}</div>
                    <div className="text-[11px] opacity-80 mt-1">{p.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live Multi-Viewport Preview */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Eye className="w-4 h-4 text-blue-600" /> Live Responsive Preview ({settings.display_type} • {settings.placement})
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50">
                {[
                  { id: 'desktop', label: 'Desktop', icon: Monitor },
                  { id: 'tablet', label: 'Tablet', icon: Tablet },
                  { id: 'mobile', label: 'Mobile', icon: Smartphone },
                ].map((vp) => (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold ${
                      viewport === vp.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    <vp.icon className="w-3.5 h-3.5" /> {vp.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-100 rounded-xl p-4 overflow-x-auto border border-slate-200">
              <div
                className="mx-auto bg-white rounded-xl overflow-hidden shadow-xs border border-slate-200 transition-all duration-300"
                style={{
                  width: viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%',
                  maxWidth: '1280px',
                }}
              >
                <HomepageNewsTicker overrideSettings={settings} overrideItems={previewItems} isPreview={true} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TickerAndPlacementStudioPage;
