import React, { useState, useEffect, useCallback } from 'react';
import { Monitor, Tablet, Smartphone, Palette, Rocket, Save } from 'lucide-react';
import apiClient from '../../../../api/client';
import { usePublicCms } from '../../../../context/PublicCmsContext';
import { useSettings } from '../../../../context/SettingsContext';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import HomepageDraftToolbar from './HomepageDraftToolbar';

const DEFAULT_TOKENS = {
  primaryColor: '#183B56',
  secondaryColor: '#0F1E33',
  accentColor: '#2563EB',
  pageBg: '#FFFFFF',
  sectionBg: '#F7F8FA',
  headingColor: '#171717',
  bodyTextColor: '#626A73',
  linkColor: '#2563EB',
  buttonBg: '#2563EB',
  buttonText: '#FFFFFF',
  buttonRadius: '8px',
  cardRadius: '16px',
  borderColor: '#E8EAED',
  shadowPreset: 'xs',
  headingFont: 'Inter',
  bodyFont: 'Inter',
  navFont: 'Inter',
  headingScale: '1',
  bodyScale: '1',
  buttonSize: 'md',
  contentMaxWidth: '1280px',
  sectionSpacing: '80px',
};

const FONT_OPTIONS = ['Inter', 'Plus Jakarta Sans', 'DM Sans', 'Roboto', 'Georgia', 'Merriweather'];

export const GlobalAppearanceEditorPage = () => {
  const { refresh: refreshPublic } = usePublicCms();
  const { refreshSettings } = useSettings();

  const [draftState, setDraftState] = useState(null);
  const [tokens, setTokens] = useState(DEFAULT_TOKENS);
  const [viewport, setViewport] = useState('desktop');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/cms/homepage/draft');
      const d = res?.data || {};
      setDraftState(d);
      setTokens({ ...DEFAULT_TOKENS, ...(d.settings?.appearance_config || {}) });
      setDirty(false);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load appearance tokens' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const setTok = (key, val) => {
    setDirty(true);
    setTokens((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = async (publishNow = false) => {
    setSaving(true);
    try {
      await apiClient.patch('/cms/settings', {
        appearance_config: tokens,
        save_as_draft: !publishNow,
        change_note: publishNow ? 'Published global appearance design tokens' : 'Saved global appearance draft',
      });
      if (publishNow) await Promise.all([refreshPublic?.(), refreshSettings?.()]);
      setNotice({
        type: 'success',
        message: publishNow ? 'Global Appearance published live across the college website.' : 'Appearance changes saved as draft.',
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to save appearance' });
    } finally {
      setSaving(false);
    }
  };

  const colorFields = [
    ['primaryColor', 'Primary Brand Color'],
    ['secondaryColor', 'Secondary Brand Color'],
    ['accentColor', 'Accent Action Color'],
    ['pageBg', 'Page Background'],
    ['sectionBg', 'Alternate Section Background'],
    ['headingColor', 'Heading Text Color'],
    ['bodyTextColor', 'Body Text Color'],
    ['linkColor', 'Hyperlink Color'],
    ['buttonBg', 'Primary Button Background'],
    ['buttonText', 'Primary Button Text'],
    ['borderColor', 'Card & Divider Border Color'],
  ];

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Management • Design Tokens"
        title="Global Appearance Editor"
        subtitle="Control institutional colors, backgrounds, typography, button/card geometry, spacing, and max width using dynamic CSS design tokens."
      />
      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} onClear={() => setNotice(null)} />}
      <HomepageDraftToolbar draftState={draftState} onRefresh={loadData} onNotice={setNotice} hasUnsavedLocal={dirty} />

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">Loading design tokens...</div>
      ) : (
        <div className="space-y-6 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Palette className="w-4 h-4 text-blue-600" /> Color Palette & Surfaces
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {colorFields.map(([key, label]) => (
                <div key={key}>
                  <label className="font-semibold text-slate-700 block mb-1">{label}</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={tokens[key] || '#2563EB'} onChange={(e) => setTok(key, e.target.value)} className="h-9 w-11 rounded border border-slate-200 cursor-pointer" />
                    <input value={tokens[key] || ''} onChange={(e) => setTok(key, e.target.value)} className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 font-mono" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="text-sm font-bold text-slate-900">Typography, Radii & Layout Scale</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Heading Font</label>
                <select value={tokens.headingFont} onChange={(e) => setTok('headingFont', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  {FONT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Body Font</label>
                <select value={tokens.bodyFont} onChange={(e) => setTok('bodyFont', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  {FONT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Navigation Font</label>
                <select value={tokens.navFont} onChange={(e) => setTok('navFont', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  {FONT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Shadow Preset</label>
                <select value={tokens.shadowPreset} onChange={(e) => setTok('shadowPreset', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="none">Flat (None)</option>
                  <option value="xs">Subtle (XS)</option>
                  <option value="sm">Elevated (SM)</option>
                  <option value="md">Card Depth (MD)</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Button Radius</label>
                <select value={tokens.buttonRadius} onChange={(e) => setTok('buttonRadius', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="4px">Sharp (4px)</option>
                  <option value="8px">Standard (8px)</option>
                  <option value="12px">Rounded (12px)</option>
                  <option value="9999px">Pill (Full)</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Card Radius</label>
                <select value={tokens.cardRadius} onChange={(e) => setTok('cardRadius', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="6px">Compact (6px)</option>
                  <option value="12px">Balanced (12px)</option>
                  <option value="16px">Modern (16px)</option>
                  <option value="24px">Editorial (24px)</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Content Max Width</label>
                <select value={tokens.contentMaxWidth} onChange={(e) => setTok('contentMaxWidth', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="1140px">Focused (1140px)</option>
                  <option value="1280px">Standard (1280px)</option>
                  <option value="1440px">Wide (1440px)</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Default Section Spacing</label>
                <select value={tokens.sectionSpacing} onChange={(e) => setTok('sectionSpacing', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="48px">Compact (48px)</option>
                  <option value="80px">Balanced (80px)</option>
                  <option value="104px">Spacious (104px)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Responsive Token Live Preview */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">Design Token Live Sample Preview</h2>
              <div className="flex gap-1.5">
                {[
                  { id: 'desktop', icon: Monitor, label: 'Desktop' },
                  { id: 'tablet', icon: Tablet, label: 'Tablet' },
                  { id: 'mobile', icon: Smartphone, label: 'Mobile' },
                ].map((vp) => {
                  const Icon = vp.icon;
                  return (
                    <button key={vp.id} type="button" onClick={() => setViewport(vp.id)} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold ${viewport === vp.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
                      <Icon className="w-3.5 h-3.5" /> {vp.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-100 flex justify-center overflow-x-auto">
              <div
                className="p-6 border transition-all"
                style={{
                  width: viewport === 'mobile' ? '360px' : viewport === 'tablet' ? '680px' : '100%',
                  backgroundColor: tokens.pageBg,
                  borderColor: tokens.borderColor,
                  borderRadius: tokens.cardRadius,
                  fontFamily: tokens.bodyFont,
                }}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: tokens.accentColor }}>Sample Institutional Eyebrow</span>
                <h3 className="text-2xl font-bold mt-1" style={{ color: tokens.headingColor, fontFamily: tokens.headingFont }}>
                  Design Token Typography & Button Sample
                </h3>
                <p className="text-xs mt-2 leading-relaxed" style={{ color: tokens.bodyTextColor }}>
                  Changes saved here automatically drive the public homepage CSS variables, surface contrasts, and card geometry across viewports.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="button" className="px-4 py-2 font-semibold text-xs" style={{ backgroundColor: tokens.buttonBg, color: tokens.buttonText, borderRadius: tokens.buttonRadius }}>
                    Primary CTA Button
                  </button>
                  <span className="text-xs font-semibold underline" style={{ color: tokens.linkColor }}>Sample Hyperlink</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" disabled={saving} onClick={() => handleSave(false)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-800 disabled:opacity-50">
              <Save className="w-4 h-4" /> Save as Draft
            </button>
            <button type="button" disabled={saving} onClick={() => handleSave(true)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 font-semibold text-white disabled:opacity-50">
              <Rocket className="w-4 h-4" /> Publish Appearance Live
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default GlobalAppearanceEditorPage;
