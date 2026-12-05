import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Eye,
  Focus,
  History,
  Layers,
  Monitor,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Sliders,
  Smartphone,
  Sparkles,
  SplitSquareHorizontal,
  Tablet,
  Undo2,
} from 'lucide-react';
import apiClient from '../../api/client';
import { resolveMediaUrl, formatBytes } from './mediaUtils';
import HomepageSectionRenderer from '../homepage/HomepageSectionRenderer';

const ASPECT_PRESETS = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: 'custom', label: 'Custom', ratio: 'custom' },
];

const DEFAULT_TRANSFORM = {
  crop: { xPct: 0, yPct: 0, widthPct: 100, heightPct: 100 },
  rotate: 0,
  resizeWidth: '',
  fitMode: 'cover',
  focalPoint: { x: 50, y: 50 },
  zoom: 1,
  aspectRatio: 'free',
  customRatioW: 16,
  customRatioH: 9,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  sharpness: 0,
  exposure: 0,
  blur: 0,
};

const TARGET_SECTION_OPTIONS = [
  { sectionKey: 'hero', label: 'Hero Section', fieldKey: 'imageUrl', defaultSettingsKey: 'hero_image_url' },
  { sectionKey: 'about', label: 'College Introduction', fieldKey: 'imageUrl' },
  { sectionKey: 'campus_life', label: 'Campus Life Spotlight', fieldKey: 'featuredImageUrl' },
  { sectionKey: 'admissions_cta', label: 'Admissions CTA Banner', fieldKey: 'backgroundImage' },
  { sectionKey: 'facilities', label: 'Facilities Showcase', fieldKey: 'facilities_showcase' },
  { sectionKey: 'footer', label: 'Public Footer Logo', fieldKey: 'footerLogoUrl' },
];

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export const MediaImageEditor = ({
  asset,
  initialSectionKey = 'hero',
  initialFieldKey = null,
  initialEntityId = null,
  onAssetUpdated,
  onAppliedToSection,
  onNotify,
}) => {
  const initialTx = useMemo(() => {
    const saved = asset?.currentVersion?.transformation || {};
    return {
      ...DEFAULT_TRANSFORM,
      ...saved,
      crop: { ...DEFAULT_TRANSFORM.crop, ...(saved.crop || {}) },
      focalPoint: {
        ...DEFAULT_TRANSFORM.focalPoint,
        ...(saved.focalPoint || asset?.default_focal_point || {}),
      },
    };
  }, [asset]);

  const [tx, setTx] = useState(initialTx);
  const [altText, setAltText] = useState(asset?.alt_text || '');
  const [caption, setCaption] = useState(asset?.caption || '');
  const [loadingPriority, setLoadingPriority] = useState(
    initialSectionKey === 'hero' ? 'eager' : 'lazy'
  );
  const [activeTab, setActiveTab] = useState('crop'); // 'crop' | 'adjust' | 'compare'
  const [focalPickMode, setFocalPickMode] = useState(false);

  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [previewMeta, setPreviewMeta] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [savingMode, setSavingMode] = useState('');

  // Homepage integrated section preview state
  const [targetSectionKey, setTargetSectionKey] = useState(initialSectionKey || 'hero');
  const [targetViewport, setTargetViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [draftSnapshot, setDraftSnapshot] = useState(null);
  const [loadingDraft, setLoadingDraft] = useState(false);

  const containerRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    setTx(initialTx);
    setAltText(asset?.alt_text || '');
    setCaption(asset?.caption || '');
    setPreviewDataUrl('');
    setPreviewMeta(null);
  }, [asset, initialTx]);

  useEffect(() => {
    if (initialSectionKey) setTargetSectionKey(initialSectionKey);
  }, [initialSectionKey]);

  // Load homepage draft for live section preview
  useEffect(() => {
    let active = true;
    setLoadingDraft(true);
    apiClient
      .get('/cms/homepage/draft')
      .then((res) => {
        if (!active) return;
        setDraftSnapshot(res?.data || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingDraft(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const originalSrc = useMemo(() => {
    const firstOriginal = (asset?.versions || []).find((v) => v.is_original) || asset?.currentVersion;
    return resolveMediaUrl(
      firstOriginal?.storage_key
        ? `/api/v1/media/serve/${firstOriginal.storage_key}`
        : asset?.variantUrls?.original || asset?.variantUrls?.large || ''
    );
  }, [asset]);

  const currentSrc = useMemo(
    () => resolveMediaUrl(asset?.variantUrls?.large || asset?.variantUrls?.original || ''),
    [asset]
  );

  // Debounced server sharp crop/adjust preview
  const requestServerPreview = useCallback(
    async (txSnapshot) => {
      if (!asset?.id) return;
      if (String(asset?.mime_type || '').includes('svg')) return;
      setPreviewLoading(true);
      try {
        const res = await apiClient.post(`/media/${asset.id}/preview-crop`, {
          transformation: {
            ...txSnapshot,
            resizeWidth: txSnapshot.resizeWidth ? Number(txSnapshot.resizeWidth) : undefined,
          },
        });
        if (res?.data?.previewDataUrl) {
          setPreviewDataUrl(res.data.previewDataUrl);
          setPreviewMeta({
            width: res.data.width,
            height: res.data.height,
            byteSize: res.data.byteSize,
          });
        }
      } catch {
        // Silent preview fallback to CSS filters
      } finally {
        setPreviewLoading(false);
      }
    },
    [asset]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      requestServerPreview(tx);
    }, 320);
    return () => clearTimeout(timer);
  }, [tx, requestServerPreview]);

  const selectedRatioNumeric = useMemo(() => {
    if (tx.aspectRatio === 'custom') {
      const w = Number(tx.customRatioW) || 16;
      const h = Number(tx.customRatioH) || 9;
      return Math.max(0.2, w / Math.max(1, h));
    }
    const found = ASPECT_PRESETS.find((p) => p.id === tx.aspectRatio);
    return found && typeof found.ratio === 'number' ? found.ratio : null;
  }, [tx.aspectRatio, tx.customRatioW, tx.customRatioH]);

  const applyAspectPreset = (presetId) => {
    const found = ASPECT_PRESETS.find((p) => p.id === presetId);
    const ratio =
      presetId === 'custom'
        ? Math.max(0.2, (Number(tx.customRatioW) || 16) / Math.max(1, Number(tx.customRatioH) || 9))
        : found?.ratio || null;

    if (!ratio) {
      setTx((prev) => ({ ...prev, aspectRatio: presetId }));
      return;
    }

    const imgW = Number(asset?.width) || 1600;
    const imgH = Number(asset?.height) || 900;
    const imgRatio = imgW / Math.max(1, imgH);

    let widthPct = 80;
    let heightPct = clamp((widthPct * imgRatio) / ratio, 12, 96);
    if (heightPct >= 95) {
      heightPct = 80;
      widthPct = clamp((heightPct * ratio) / imgRatio, 12, 96);
    }

    setTx((prev) => ({
      ...prev,
      aspectRatio: presetId,
      crop: {
        xPct: Math.round(((100 - widthPct) / 2) * 10) / 10,
        yPct: Math.round(((100 - heightPct) / 2) * 10) / 10,
        widthPct: Math.round(widthPct * 10) / 10,
        heightPct: Math.round(heightPct * 10) / 10,
      },
    }));
  };

  // Interactive crop drag handlers
  const startCropDrag = (mode, e) => {
    e.stopPropagation();
    e.preventDefault();
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      rect,
      startCrop: { ...tx.crop },
    };
  };

  useEffect(() => {
    const onPointerMove = (e) => {
      if (!dragRef.current) return;
      const { mode, startX, startY, rect, startCrop } = dragRef.current;
      const dxPct = ((e.clientX - startX) / Math.max(1, rect.width)) * 100;
      const dyPct = ((e.clientY - startY) / Math.max(1, rect.height)) * 100;

      if (mode === 'move') {
        const nextX = clamp(startCrop.xPct + dxPct, 0, 100 - startCrop.widthPct);
        const nextY = clamp(startCrop.yPct + dyPct, 0, 100 - startCrop.heightPct);
        setTx((prev) => ({
          ...prev,
          crop: {
            ...prev.crop,
            xPct: Math.round(nextX * 10) / 10,
            yPct: Math.round(nextY * 10) / 10,
          },
        }));
      } else if (mode === 'resize') {
        let nextW = clamp(startCrop.widthPct + dxPct, 10, 100 - startCrop.xPct);
        let nextH = clamp(startCrop.heightPct + dyPct, 10, 100 - startCrop.yPct);

        if (selectedRatioNumeric) {
          const imgW = Number(asset?.width) || 1600;
          const imgH = Number(asset?.height) || 900;
          const imgRatio = imgW / Math.max(1, imgH);
          nextH = (nextW * imgRatio) / selectedRatioNumeric;
          if (startCrop.yPct + nextH > 100) {
            nextH = 100 - startCrop.yPct;
            nextW = (nextH * selectedRatioNumeric) / imgRatio;
          }
        }

        setTx((prev) => ({
          ...prev,
          crop: {
            ...prev.crop,
            widthPct: Math.round(clamp(nextW, 10, 100 - startCrop.xPct) * 10) / 10,
            heightPct: Math.round(clamp(nextH, 10, 100 - startCrop.yPct) * 10) / 10,
          },
        }));
      }
    };

    const onPointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [selectedRatioNumeric, asset]);

  const handleCanvasClick = (e) => {
    if (!focalPickMode || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100);
    const y = clamp(((e.clientY - rect.top) / Math.max(1, rect.height)) * 100, 0, 100);
    setTx((prev) => ({
      ...prev,
      focalPoint: { x: Math.round(x), y: Math.round(y) },
    }));
  };

  const handleSaveTransform = async (mode) => {
    if (!asset?.id) return;
    setSavingMode(mode);
    try {
      await apiClient.patch(`/media/${asset.id}`, {
        alt_text: altText,
        caption,
        default_focal_point: tx.focalPoint,
      });

      const res = await apiClient.post(`/media/${asset.id}/transform`, {
        mode,
        transformation: {
          ...tx,
          resizeWidth: tx.resizeWidth ? Number(tx.resizeWidth) : undefined,
        },
        save_note: `Saved via Media Image Editor (${mode})`,
      });
      const updated = res?.data;
      onNotify?.({ type: 'success', message: res?.message || 'Image version saved.' });
      onAssetUpdated?.(updated);
    } catch (err) {
      onNotify?.({ type: 'error', message: err?.message || 'Failed to save transformation.' });
    } finally {
      setSavingMode('');
    }
  };

  const handleRestoreOriginal = async () => {
    const origVersion = (asset?.versions || []).find((v) => v.is_original) || asset?.versions?.[asset.versions.length - 1];
    if (!origVersion?.id) return;
    setSavingMode('restore');
    try {
      const res = await apiClient.post(`/media/${asset.id}/restore-version/${origVersion.id}`);
      setTx(DEFAULT_TRANSFORM);
      onNotify?.({ type: 'success', message: 'Restored original source image.' });
      onAssetUpdated?.(res?.data);
    } catch (err) {
      onNotify?.({ type: 'error', message: err?.message || 'Unable to restore original.' });
    } finally {
      setSavingMode('');
    }
  };

  const handleApplyToSection = async () => {
    if (!asset?.id) return;
    const targetMeta = TARGET_SECTION_OPTIONS.find((t) => t.sectionKey === targetSectionKey) || TARGET_SECTION_OPTIONS[0];
    setSavingMode('apply_section');
    try {
      const res = await apiClient.post('/media/replace-homepage-image', {
        sectionKey: targetSectionKey,
        entityId: initialEntityId || undefined,
        fieldKey: initialFieldKey || targetMeta.fieldKey,
        mediaAssetId: asset.id,
        mediaVersionId: asset.current_version_id || undefined,
        imageSettings: {
          fitMode: tx.fitMode,
          focalPoint: tx.focalPoint,
          aspectRatio: tx.aspectRatio === 'free' ? 'auto' : tx.aspectRatio.replace(':', '/'),
          altText: altText || asset.alt_text || asset.title,
          caption,
          loadingPriority,
        },
        saveAsDraft: true,
      });

      onNotify?.({
        type: 'success',
        message: `Applied to "${targetMeta.label}" (saved as homepage draft). Publish Homepage Draft when ready.`,
      });
      onAppliedToSection?.(res?.data);
    } catch (err) {
      onNotify?.({ type: 'error', message: err?.message || 'Failed to bind image to section.' });
    } finally {
      setSavingMode('');
    }
  };

  // Build cloned section + liveSettings for real HomepageSectionRenderer preview
  const livePreviewModel = useMemo(() => {
    if (!draftSnapshot) return null;
    const rawSettings = draftSnapshot.settings || {};
    const sections = draftSnapshot.sections || [];
    const baseSection = sections.find((s) => s.section_key === targetSectionKey) || {
      section_key: targetSectionKey,
      section_type: targetSectionKey,
      heading: 'Homepage Section Preview',
      subheading: 'Live responsive composition preview with your edited image.',
      section_config: {},
      style_config: {},
      max_items: 4,
    };

    const effectivePreviewUrl = previewDataUrl || currentSrc;
    const effectiveMedia = {
      mediaAssetId: asset?.id,
      mediaVersionId: asset?.current_version_id,
      url: effectivePreviewUrl,
      variantUrls: previewDataUrl ? {} : asset?.variantUrls || {},
      fitMode: tx.fitMode,
      focalPoint: tx.focalPoint,
      altText: altText || asset?.title,
      aspectRatio: tx.aspectRatio === 'free' ? 'auto' : tx.aspectRatio.replace(':', '/'),
      loadingPriority,
    };

    const clonedCfg = { ...(baseSection.section_config || {}) };
    if (targetSectionKey === 'hero') {
      clonedCfg.preferSectionContent = true;
      clonedCfg.imageUrl = effectivePreviewUrl;
      clonedCfg.imageMedia = effectiveMedia;
      clonedCfg.imageCrop = tx.fitMode;
    } else if (targetSectionKey === 'about') {
      clonedCfg.imageUrl = effectivePreviewUrl;
      clonedCfg.imageMedia = effectiveMedia;
    } else if (targetSectionKey === 'campus_life') {
      clonedCfg.featuredImageUrl = effectivePreviewUrl;
      clonedCfg.featuredImageMedia = effectiveMedia;
    } else if (targetSectionKey === 'admissions_cta') {
      clonedCfg.backgroundImage = effectivePreviewUrl;
      clonedCfg.backgroundImageMedia = effectiveMedia;
    }

    const clonedSection = { ...baseSection, section_config: clonedCfg };
    const clonedFacilities = Array.isArray(rawSettings.facilities_showcase)
      ? rawSettings.facilities_showcase.map((f, idx) =>
          idx === 0 && targetSectionKey === 'facilities'
            ? { ...f, imageUrl: effectivePreviewUrl, imageMedia: effectiveMedia }
            : f
        )
      : [];

    const liveSettings = {
      collegeName: rawSettings.college_name || 'Apex Intermediate & Degree College',
      shortName: rawSettings.short_name || 'Apex College',
      tagline: rawSettings.tagline || 'Excellence in Education',
      code: rawSettings.college_code || '24018',
      estdYear: rawSettings.estd_year || '1998',
      heroTitle: rawSettings.hero_title || 'Building Knowledge. Shaping Futures.',
      heroSubtitle: rawSettings.hero_subtitle || '',
      heroCtaText: rawSettings.hero_cta_text || 'Explore Admissions',
      heroImageUrl: targetSectionKey === 'hero' ? effectivePreviewUrl : rawSettings.hero_image_url,
      aboutText: rawSettings.about_text || '',
      quickStats: Array.isArray(rawSettings.quick_stats) ? rawSettings.quick_stats : [],
      facilitiesShowcase: clonedFacilities,
      admissionsBannerConfig: rawSettings.admissions_banner_config || {},
      phone: rawSettings.phone || '+91 (040) 2345-6789',
      email: rawSettings.email || 'admissions@apexcollege.edu.in',
      address: rawSettings.address || 'Campus Main Road',
      admissionsOpen: rawSettings.admissions_open !== false,
      showToppersOnHomepage: rawSettings.show_toppers_on_homepage !== false,
      footerLogoUrl: targetSectionKey === 'footer' ? effectivePreviewUrl : rawSettings.footer_config?.footerLogoUrl,
    };

    return {
      section: clonedSection,
      liveSettings,
      bootstrap: { settings: { footerLogoUrl: liveSettings.footerLogoUrl }, heroBanners: [] },
      previewUrl: effectivePreviewUrl,
    };
  }, [draftSnapshot, targetSectionKey, previewDataUrl, currentSrc, asset, tx, altText, loadingPriority]);

  const cssFilterPreview = `brightness(${100 + Number(tx.brightness || 0) + Number(tx.exposure || 0) * 0.5}%) contrast(${100 + Number(tx.contrast || 0)}%) saturate(${100 + Number(tx.saturation || 0)}%) blur(${Number(tx.blur || 0)}px)`;

  if (!asset) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
        Select an image from the Media Library or upload one first to edit.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Editor Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'crop', label: 'Crop & Framing', icon: Crop },
            { id: 'adjust', label: 'Sharp Adjustments', icon: Sliders },
            { id: 'compare', label: 'Original vs Edited', icon: SplitSquareHorizontal },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTx(DEFAULT_TRANSFORM);
              setPreviewDataUrl('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Undo2 className="w-3.5 h-3.5" /> Discard Changes
          </button>
          <button
            type="button"
            disabled={Boolean(savingMode)}
            onClick={handleRestoreOriginal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 disabled:opacity-60"
          >
            <History className="w-3.5 h-3.5" /> Restore Original
          </button>
          <button
            type="button"
            disabled={Boolean(savingMode)}
            onClick={() => handleSaveTransform('save_crop')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 disabled:opacity-60"
          >
            <Crop className="w-3.5 h-3.5" /> {savingMode === 'save_crop' ? 'Saving...' : 'Save Crop'}
          </button>
          <button
            type="button"
            disabled={Boolean(savingMode)}
            onClick={() => handleSaveTransform('replace_current')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Replace Current
          </button>
          <button
            type="button"
            disabled={Boolean(savingMode)}
            onClick={() => handleSaveTransform('new_version')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" /> {savingMode === 'new_version' ? 'Processing...' : 'Save as New Version'}
          </button>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Interactive Canvas / Comparison */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-bold text-slate-900 flex items-center gap-2">
              <span>{asset.title}</span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono text-[10px]">
                v{asset.currentVersion?.version_number || 1} • {asset.width || '?'}x{asset.height || '?'}px
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFocalPickMode((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold border ${
                  focalPickMode
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Focus className="w-3.5 h-3.5" /> {focalPickMode ? 'Click Image for Focal Point' : `Focal (${tx.focalPoint.x}%, ${tx.focalPoint.y}%)`}
              </button>
            </div>
          </div>

          {activeTab === 'compare' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                <div className="px-3 py-1.5 bg-slate-100 text-[11px] font-bold text-slate-700 flex justify-between">
                  <span>Original Uncropped Source</span>
                  <span>{asset.width}x{asset.height}px</span>
                </div>
                <img src={originalSrc || currentSrc} alt="Original" className="w-full h-72 object-contain bg-neutral-900/5" />
              </div>
              <div className="border border-blue-200 rounded-xl overflow-hidden bg-slate-50">
                <div className="px-3 py-1.5 bg-blue-50 text-[11px] font-bold text-blue-700 flex justify-between">
                  <span>Processed Output Preview {previewLoading ? '(rendering...)' : ''}</span>
                  <span>
                    {previewMeta ? `${previewMeta.width}x${previewMeta.height}px • ${formatBytes(previewMeta.byteSize)}` : 'Live CSS'}
                  </span>
                </div>
                <img
                  src={previewDataUrl || currentSrc}
                  alt="Edited preview"
                  className="w-full h-72 bg-neutral-900/5"
                  style={{
                    objectFit: tx.fitMode,
                    objectPosition: `${tx.focalPoint.x}% ${tx.focalPoint.y}%`,
                    filter: previewDataUrl ? undefined : cssFilterPreview,
                  }}
                />
              </div>
            </div>
          ) : (
            <div
              ref={containerRef}
              onClick={handleCanvasClick}
              className={`relative w-full overflow-hidden rounded-xl border border-slate-300 bg-slate-900 select-none ${
                focalPickMode ? 'cursor-crosshair' : ''
              }`}
              style={{ maxHeight: '460px' }}
            >
              <img
                src={currentSrc}
                alt={altText || asset.title}
                draggable={false}
                className="w-full h-auto max-h-[460px] object-contain mx-auto block"
                style={{
                  filter: cssFilterPreview,
                  transform: `rotate(${Number(tx.rotate || 0)}deg) scale(${Number(tx.zoom || 1)})`,
                }}
              />

              {/* Darkened mask + Interactive Crop Box */}
              {!focalPickMode && (
                <div
                  onPointerDown={(e) => startCropDrag('move', e)}
                  style={{
                    left: `${tx.crop.xPct}%`,
                    top: `${tx.crop.yPct}%`,
                    width: `${tx.crop.widthPct}%`,
                    height: `${tx.crop.heightPct}%`,
                    boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.55)',
                  }}
                  className="absolute border-2 border-white cursor-move"
                >
                  {/* Rule of thirds grid lines */}
                  <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div key={idx} className="border border-white/25" />
                    ))}
                  </div>
                  {/* Resize SE Handle */}
                  <div
                    onPointerDown={(e) => startCropDrag('resize', e)}
                    title="Drag to resize crop region"
                    className="absolute -right-2 -bottom-2 w-4 h-4 rounded-full bg-blue-600 border-2 border-white cursor-nwse-resize shadow"
                  />
                </div>
              )}

              {/* Focal point indicator */}
              <div
                style={{ left: `${tx.focalPoint.x}%`, top: `${tx.focalPoint.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-emerald-400 bg-emerald-500/40 pointer-events-none shadow"
              />
            </div>
          )}

          {/* Server Sharp Output strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-200">
            <div>
              Crop Region: <span className="font-mono font-semibold">{tx.crop.widthPct}% x {tx.crop.heightPct}%</span> from ({tx.crop.xPct}%, {tx.crop.yPct}%)
            </div>
            <div>
              {previewLoading ? (
                <span className="text-blue-600 font-semibold">Generating real sharp output preview...</span>
              ) : previewMeta ? (
                <span>
                  Sharp Output: <strong>{previewMeta.width}x{previewMeta.height}px</strong> ({formatBytes(previewMeta.byteSize)})
                </span>
              ) : (
                <span>Drag box to frame or click Focal Point</span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Controls Panel */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
          {activeTab === 'crop' || activeTab === 'compare' ? (
            <>
              <div>
                <label className="font-bold text-slate-800 block mb-2">Aspect Ratio Presets</label>
                <div className="flex flex-wrap gap-1.5">
                  {ASPECT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyAspectPreset(p.id)}
                      className={`px-2.5 py-1.5 rounded-lg font-semibold border ${
                        tx.aspectRatio === p.id
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                {tx.aspectRatio === 'custom' && (
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <input
                      type="number"
                      min={1}
                      value={tx.customRatioW}
                      onChange={(e) => setTx((p) => ({ ...p, customRatioW: e.target.value }))}
                      placeholder="Ratio W"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                    />
                    <input
                      type="number"
                      min={1}
                      value={tx.customRatioH}
                      onChange={(e) => setTx((p) => ({ ...p, customRatioH: e.target.value }))}
                      placeholder="Ratio H"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Rotate Image</label>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setTx((p) => ({ ...p, rotate: (Number(p.rotate || 0) - 90 + 360) % 360 }))}
                      className="flex-1 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 inline-flex items-center justify-center gap-1 font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> -90°
                    </button>
                    <button
                      type="button"
                      onClick={() => setTx((p) => ({ ...p, rotate: (Number(p.rotate || 0) + 90) % 360 }))}
                      className="flex-1 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 inline-flex items-center justify-center gap-1 font-semibold"
                    >
                      <RotateCw className="w-3.5 h-3.5" /> +90°
                    </button>
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Resize Max Width (px)</label>
                  <input
                    type="number"
                    min={100}
                    max={4000}
                    placeholder="Auto (e.g. 1600)"
                    value={tx.resizeWidth}
                    onChange={(e) => setTx((p) => ({ ...p, resizeWidth: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Fit Mode</label>
                  <select
                    value={tx.fitMode}
                    onChange={(e) => setTx((p) => ({ ...p, fitMode: e.target.value }))}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="cover">Cover (Fill)</option>
                    <option value="contain">Contain (Fit)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Focal X (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={tx.focalPoint.x}
                    onChange={(e) => setTx((p) => ({ ...p, focalPoint: { ...p.focalPoint, x: clamp(Number(e.target.value), 0, 100) } }))}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Focal Y (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={tx.focalPoint.y}
                    onChange={(e) => setTx((p) => ({ ...p, focalPoint: { ...p.focalPoint, y: clamp(Number(e.target.value), 0, 100) } }))}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <label className="font-bold text-slate-800 block">Accessibility Alt Text & Caption</label>
                <input
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="Describe image for screen readers & SEO"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Optional caption"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                  />
                  <select
                    value={loadingPriority}
                    onChange={(e) => setLoadingPriority(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="eager">Loading: Eager (Above Fold)</option>
                    <option value="lazy">Loading: Lazy</option>
                  </select>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" /> Server-Processed Color & Detail
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setTx((p) => ({ ...p, brightness: 0, contrast: 0, saturation: 0, sharpness: 0, exposure: 0, blur: 0 }))
                  }
                  className="text-[11px] font-semibold text-blue-600 hover:underline"
                >
                  Reset Sliders
                </button>
              </div>
              {[
                { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
                { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
                { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
                { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
                { key: 'sharpness', label: 'Sharpness', min: 0, max: 10 },
                { key: 'blur', label: 'Blur', min: 0, max: 10 },
              ].map((s) => (
                <div key={s.key} className="space-y-1">
                  <div className="flex justify-between font-semibold text-slate-700">
                    <span>{s.label}</span>
                    <span className="font-mono">{tx[s.key] || 0}</span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    value={tx[s.key] || 0}
                    onChange={(e) => setTx((p) => ({ ...p, [s.key]: Number(e.target.value) }))}
                    className="w-full accent-blue-600"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Target Section Binding Box */}
          <div className="border-t border-slate-200 pt-4 space-y-2">
            <label className="font-bold text-slate-900 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600" /> Apply Independently to Homepage Section
            </label>
            <div className="flex flex-wrap gap-2">
              <select
                value={targetSectionKey}
                onChange={(e) => setTargetSectionKey(e.target.value)}
                className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-semibold"
              >
                {TARGET_SECTION_OPTIONS.map((opt) => (
                  <option key={opt.sectionKey} value={opt.sectionKey}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={Boolean(savingMode)}
                onClick={handleApplyToSection}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5" />
                {savingMode === 'apply_section' ? 'Applying...' : 'Apply to Draft Section'}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Updates only the selected section placement and crop settings without overwriting other pages sharing this asset.
            </p>
          </div>
        </div>
      </div>

      {/* Live Target Homepage Section Responsive Preview */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-600" /> Live Homepage Section Preview ({targetSectionKey})
            </h3>
            <p className="text-xs text-slate-500">
              Rendered with the actual homepage section component across desktop, tablet, and mobile breakpoints before publishing.
            </p>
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
                onClick={() => setTargetViewport(vp.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${
                  targetViewport === vp.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <vp.icon className="w-3.5 h-3.5" /> {vp.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-slate-100 rounded-xl p-4 overflow-x-auto border border-slate-200">
          <div
            className="mx-auto bg-white rounded-xl overflow-hidden shadow-sm border border-slate-200 transition-all duration-300"
            style={{
              width: targetViewport === 'mobile' ? '390px' : targetViewport === 'tablet' ? '768px' : '100%',
              maxWidth: '1280px',
            }}
          >
            {loadingDraft ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading homepage draft preview...</div>
            ) : targetSectionKey === 'footer' && livePreviewModel ? (
              <div className="p-6 flex items-center gap-3 border-t border-slate-200 bg-white">
                <img
                  src={livePreviewModel.previewUrl}
                  alt={altText || 'Footer Logo Preview'}
                  className="w-12 h-12 rounded-lg border border-slate-200"
                  style={{
                    objectFit: tx.fitMode,
                    objectPosition: `${tx.focalPoint.x}% ${tx.focalPoint.y}%`,
                  }}
                />
                <div>
                  <div className="font-bold text-sm text-slate-900">{livePreviewModel.liveSettings.collegeName}</div>
                  <div className="text-xs text-slate-500">Public Footer Brand Logo Preview</div>
                </div>
              </div>
            ) : livePreviewModel ? (
              <HomepageSectionRenderer
                section={livePreviewModel.section}
                bootstrap={livePreviewModel.bootstrap}
                bundle={{ notices: [], news: [], timetables: [], exams: [], holidays: [], gallery: [], toppers: [], achievements: [], reviews: [] }}
                liveSettings={livePreviewModel.liveSettings}
                branches={[]}
                isPreview={true}
              />
            ) : (
              <div className="p-8 text-center text-xs text-slate-500">Preview unavailable until draft loads.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MediaImageEditor;
