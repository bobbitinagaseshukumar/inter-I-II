import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Megaphone,
  Pause,
  Pin,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/api/apiClient';
import { getAnonymousSessionId } from '../../services/cache/publicDataCache';
import ResponsiveCmsImage from '../media/ResponsiveCmsImage';

const HEIGHT_CLASS = {
  compact: 'py-2',
  normal: 'py-3',
  spacious: 'py-5',
};

const FONT_CLASS = {
  xs: 'text-xs',
  sm: 'text-xs sm:text-sm',
  base: 'text-sm sm:text-base',
  lg: 'text-base sm:text-lg',
};

const PRIORITY_BADGE = {
  Emergency: 'bg-rose-600 text-white border-rose-500',
  Urgent: 'bg-amber-500 text-slate-950 border-amber-400',
  Important: 'bg-blue-600 text-white border-blue-500',
  Normal: 'bg-white/15 text-current border-white/25',
};

export const HomepageNewsTicker = ({
  updatesData = null,
  overrideSettings = null,
  overrideItems = null,
  isPreview = false,
}) => {
  const navigate = useNavigate();
  const settings = overrideSettings || updatesData?.settings || {};
  const rawItems = Array.isArray(overrideItems) ? overrideItems : updatesData?.items || [];

  const [paused, setPaused] = useState(false);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [selectedItem, setSelectedItem] = useState(null);
  const recordedImpressionsRef = useRef(new Set());

  const maxItems = Math.max(1, Number(settings.maximum_items) || 12);
  const items = useMemo(() => rawItems.slice(0, maxItems), [rawItems, maxItems]);

  // Privacy-preserving anonymous impression tracking once per visible item per session
  useEffect(() => {
    if (isPreview || items.length === 0) return;
    const anonId = getAnonymousSessionId();
    for (const item of items.slice(0, 5)) {
      if (!item?.id || recordedImpressionsRef.current.has(item.id)) continue;
      recordedImpressionsRef.current.add(item.id);
      apiClient
        .post(`/public/homepage-updates/${item.id}/impression`, { anonymousSessionId: anonId })
        .catch(() => {});
    }
  }, [items, isPreview]);

  useEffect(() => {
    if (settings.display_type !== 'carousel' || paused || items.length <= 1) return;
    const t = setInterval(() => setCarouselIdx((i) => (i + 1) % items.length), 5000);
    return () => clearInterval(t);
  }, [settings.display_type, paused, items.length]);

  if (settings.is_enabled === false || items.length === 0) {
    return null;
  }

  const displayType = settings.display_type || 'ticker';
  const paddingCls = HEIGHT_CLASS[settings.bar_height] || HEIGHT_CLASS.normal;
  const fontCls = FONT_CLASS[settings.font_size] || FONT_CLASS.sm;
  const maxWidth = settings.container_width || '1280px';
  const bgColor = settings.background_color || '#183B56';
  const textColor = settings.text_color || '#FFFFFF';
  const accentColor = settings.accent_color || '#60A5FA';
  const speedSec = Math.max(8, Number(settings.scrolling_speed) || 32);
  const scrollingActive = settings.scrolling_enabled !== false && !paused;

  const handleItemClick = (item, e) => {
    if (e) e.stopPropagation();
    if (!isPreview && item?.id) {
      apiClient
        .post(`/public/homepage-updates/${item.id}/click`, { anonymousSessionId: getAnonymousSessionId() })
        .catch(() => {});
    }
    if (item?.destination_type === 'internal' || item?.destination_type === 'login') {
      if (item.destination) {
        navigate(item.destination);
        return;
      }
    }
    if (item?.destination_type === 'external' || item?.destination_type === 'document') {
      const targetUrl = item.destination || item.attachment_url;
      if (targetUrl) {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
        return;
      }
    }
    setSelectedItem(item);
  };

  const renderBadge = (item) => (
    <>
      {item.priority === 'Emergency' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-600 text-white animate-pulse">
          <AlertTriangle className="w-3 h-3" /> Emergency
        </span>
      )}
      {settings.show_category !== false && item.category && (
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
            PRIORITY_BADGE[item.priority] || PRIORITY_BADGE.Normal
          }`}
        >
          {item.category}
        </span>
      )}
    </>
  );

  const renderDate = (item) => {
    if (settings.show_date === false) return null;
    const d = item.published_at || item.created_at;
    if (!d) return null;
    return (
      <span className="opacity-75 text-[11px] font-mono shrink-0">
        {new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
      </span>
    );
  };

  const activeCarousel = items[carouselIdx % Math.max(1, items.length)] || items[0];

  return (
    <>
      <section
        aria-label="Homepage Updates and Notices"
        className={`border-b border-black/10 ${paddingCls}`}
        style={{ backgroundColor: bgColor, color: textColor }}
      >
        <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth }}>
          {/* 1. MARQUEE HORIZONTAL TICKER */}
          {displayType === 'ticker' && (
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="flex items-center gap-2 shrink-0 pr-3 border-r border-white/20">
                <Megaphone className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                <span className="font-bold text-xs uppercase tracking-wider whitespace-nowrap">
                  {settings.section_title || 'Updates'}
                </span>
              </div>

              <div
                className="flex-1 overflow-hidden relative group"
                onMouseEnter={() => settings.pause_on_hover !== false && setPaused(true)}
                onMouseLeave={() => settings.pause_on_hover !== false && setPaused(false)}
              >
                <style>{`
                  @keyframes apexMarqueeScroll {
                    0% { transform: translateX(0%); }
                    100% { transform: translateX(-50%); }
                  }
                  @media (prefers-reduced-motion: reduce) {
                    .apex-marquee-track {
                      animation: none !important;
                      transform: none !important;
                    }
                  }
                `}</style>
                <div
                  className="apex-marquee-track flex items-center gap-8 w-max"
                  style={
                    scrollingActive
                      ? { animation: `apexMarqueeScroll ${speedSec}s linear infinite` }
                      : { animation: 'none' }
                  }
                >
                  {[...items, ...(items.length > 1 ? items : [])].map((item, idx) => (
                    <button
                      key={`${item.id}-${idx}`}
                      type="button"
                      onClick={(e) => handleItemClick(item, e)}
                      className={`inline-flex items-center gap-2 hover:underline text-left whitespace-nowrap ${fontCls}`}
                    >
                      {item.is_pinned && <Pin className="w-3 h-3 opacity-80" />}
                      {renderBadge(item)}
                      <span className="font-semibold">{item.title}</span>
                      {renderDate(item)}
                      {settings.show_action_button !== false && (
                        <span className="text-[11px] font-bold inline-flex items-center gap-0.5" style={{ color: accentColor }}>
                          {item.action_button_text || 'Details'} <ArrowRight className="w-3 h-3" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? 'Resume ticker scrolling' : 'Pause ticker scrolling'}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
                <Link
                  to="/announcements"
                  className="hidden sm:inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20"
                >
                  All <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          )}

          {/* 2. STATIC BAR & COMPACT STRIP */}
          {(displayType === 'static_bar' || displayType === 'compact_strip') && (
            <div className={`flex flex-wrap items-center justify-between gap-3 ${fontCls}`}>
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <Bell className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                {renderBadge(items[0])}
                <button
                  type="button"
                  onClick={() => handleItemClick(items[0])}
                  className="font-semibold truncate hover:underline text-left"
                >
                  {items[0].title}
                </button>
                {renderDate(items[0])}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {settings.show_action_button !== false && (
                  <button
                    type="button"
                    onClick={() => handleItemClick(items[0])}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white/15 hover:bg-white/25 inline-flex items-center gap-1"
                  >
                    <span>{items[0].action_button_text || 'Read More'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
                <Link to="/announcements" className="text-xs font-semibold hover:underline" style={{ color: accentColor }}>
                  All Updates ({items.length})
                </Link>
              </div>
            </div>
          )}

          {/* 3. BREAKING BANNER */}
          {displayType === 'breaking_banner' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600 text-white text-[11px] font-extrabold uppercase tracking-wider shrink-0">
                  <span className="w-2 h-2 rounded-full bg-white animate-ping" /> BREAKING UPDATE
                </span>
                <button
                  type="button"
                  onClick={() => handleItemClick(items[0])}
                  className={`font-bold truncate hover:underline text-left ${fontCls}`}
                >
                  {items[0].title}
                </button>
                {renderDate(items[0])}
              </div>
              {items.length > 1 && (
                <div className="hidden md:flex items-center gap-3 text-xs opacity-90">
                  {items.slice(1, 3).map((it) => (
                    <button key={it.id} type="button" onClick={() => handleItemClick(it)} className="hover:underline truncate max-w-[200px]">
                      • {it.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. CAROUSEL */}
          {displayType === 'carousel' && activeCarousel && (
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setCarouselIdx((i) => (i - 1 + items.length) % items.length)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 shrink-0"
                aria-label="Previous update"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleItemClick(activeCarousel)}
                className="flex-1 min-w-0 flex flex-wrap items-center justify-center gap-2.5 text-center"
              >
                {renderBadge(activeCarousel)}
                <span className={`font-bold hover:underline truncate ${fontCls}`}>{activeCarousel.title}</span>
                {renderDate(activeCarousel)}
                {settings.show_action_button !== false && (
                  <span className="text-xs font-bold inline-flex items-center gap-1" style={{ color: accentColor }}>
                    {activeCarousel.action_button_text || 'Open'} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setCarouselIdx((i) => (i + 1) % items.length)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 shrink-0"
                aria-label="Next update"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 5. FEATURED ANNOUNCEMENT CARDS */}
          {displayType === 'featured_card' && (
            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4" style={{ color: accentColor }} />
                  {settings.section_title || 'Featured Campus Updates'}
                </h3>
                <Link to="/announcements" className="text-xs font-semibold hover:underline" style={{ color: accentColor }}>
                  View All Notices →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {items.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    className="cursor-pointer rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 overflow-hidden flex flex-col justify-between transition-colors"
                  >
                    <div>
                      {item.image_url && (
                        <div className="h-36 overflow-hidden bg-black/20">
                          <ResponsiveCmsImage src={item.image_url} alt={item.title} className="w-full h-full object-cover" />
                        </div>
                      )}
                      <div className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          {renderBadge(item)}
                          {renderDate(item)}
                        </div>
                        <h4 className="font-bold text-sm line-clamp-2">{item.title}</h4>
                        {item.short_description && (
                          <p className="text-xs opacity-80 line-clamp-2">{item.short_description}</p>
                        )}
                      </div>
                    </div>
                    {settings.show_action_button !== false && (
                      <div className="px-4 pb-3 pt-1 text-xs font-bold flex items-center gap-1" style={{ color: accentColor }}>
                        {item.action_button_text || 'Read Details'} <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. RECENT UPDATES LIST */}
          {displayType === 'recent_list' && (
            <div className="space-y-3 py-2">
              <div className="flex items-center justify-between border-b border-white/15 pb-2">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Megaphone className="w-4 h-4" style={{ color: accentColor }} />
                  {settings.section_title || 'Recent Updates & Circulars'}
                </h3>
                <Link to="/announcements" className="text-xs font-semibold hover:underline" style={{ color: accentColor }}>
                  All Announcements →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className="p-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-between gap-3 text-left transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {renderBadge(item)}
                        {renderDate(item)}
                      </div>
                      <div className={`font-bold truncate ${fontCls}`}>{item.title}</div>
                    </div>
                    {settings.show_action_button !== false && (
                      <ArrowRight className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Rich Update Details Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-[1650] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[85vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold uppercase">
                  {selectedItem.category || 'Update'}
                </span>
                {selectedItem.priority && selectedItem.priority !== 'Normal' && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold uppercase">
                    {selectedItem.priority}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                aria-label="Close update modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <h3 className="text-xl font-bold text-slate-900">{selectedItem.title}</h3>
              {selectedItem.published_at && (
                <div className="text-xs text-slate-500">
                  Published: {new Date(selectedItem.published_at).toLocaleString('en-IN')}
                </div>
              )}
              {selectedItem.image_url && (
                <div className="rounded-xl overflow-hidden border border-slate-200 max-h-64">
                  <ResponsiveCmsImage src={selectedItem.image_url} alt={selectedItem.title} className="w-full h-full object-cover" />
                </div>
              )}
              {selectedItem.short_description && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs sm:text-sm font-medium text-slate-700">
                  {selectedItem.short_description}
                </div>
              )}
              {selectedItem.content && (
                <div className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {selectedItem.content}
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-2">
                {selectedItem.attachment_url && (
                  <a
                    href={selectedItem.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    <FileText className="w-3.5 h-3.5" /> Open Attachment <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {selectedItem.destination && (
                  <Link
                    to={selectedItem.destination}
                    onClick={() => setSelectedItem(null)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                  >
                    {selectedItem.action_button_text || 'Continue'} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default HomepageNewsTicker;
