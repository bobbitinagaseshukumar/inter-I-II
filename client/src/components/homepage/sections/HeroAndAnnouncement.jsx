import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../../ui/Button/Button';
import ResponsiveCmsImage from '../../media/ResponsiveCmsImage';

export const AnnouncementBarSection = ({ section, bootstrap, bundle }) => {
  const bars = Array.isArray(bootstrap?.announcementBars) ? bootstrap.announcementBars : [];
  if (bars.length === 0 && (!bundle?.notices || bundle.notices.length === 0)) return null;
  const activeBar = bars[0];
  return (
    <div
      className="text-white border-b border-slate-800/20"
      style={{ backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-primary, #183B56)' }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-200 font-semibold text-[11px] shrink-0">
            <Megaphone className="w-3 h-3" />
            {activeBar?.badge_text || section?.heading || 'Live Dispatch'}
          </span>
          <span className="font-medium truncate">
            {activeBar?.title || bundle?.notices?.[0]?.title}
            {activeBar?.subtitle ? ` — ${activeBar.subtitle}` : ''}
          </span>
        </div>
        <Link
          to={activeBar?.cta_url || '/announcements'}
          className="text-blue-200 hover:text-white font-semibold inline-flex items-center gap-1 shrink-0"
        >
          <span>{activeBar?.cta_text || 'View All Notices'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
};

export const HeroSection = ({ section, bootstrap, liveSettings }) => {
  const [heroIndex, setHeroIndex] = useState(0);
  const cfg = section?.section_config || {};
  const styleCfg = section?.style_config || {};

  const heroSlides = useMemo(() => {
    const publishedHeroes = Array.isArray(bootstrap?.heroBanners) ? bootstrap.heroBanners : [];
    const preferSection = cfg.preferSectionContent !== false;
    if (publishedHeroes.length > 0 && !preferSection) {
      return publishedHeroes.map((b) => ({
        id: b.id,
        badge: b.badge_text || cfg.badgeText || `${liveSettings.tagline.toUpperCase()} • ESTD. ${liveSettings.estdYear}`,
        title: cfg.overrideTitle || b.title || section?.heading || liveSettings.heroTitle,
        subtitle: cfg.overrideSubtitle || b.subtitle || section?.subheading || liveSettings.heroSubtitle,
        imageUrl: cfg.imageUrl || b.image_url || liveSettings.heroImageUrl,
        imageMedia: cfg.imageUrl ? cfg.imageMedia : null,
        primaryCtaLabel: cfg.primaryCtaLabel || b.cta_text || liveSettings.heroCtaText || 'Explore Admissions',
        primaryCtaUrl: cfg.primaryCtaUrl || b.cta_url || '/admissions',
        secondaryCtaLabel: cfg.secondaryCtaLabel || b.secondary_cta_text || 'Discover Our Campus',
        secondaryCtaUrl: cfg.secondaryCtaUrl || b.secondary_cta_url || '#about',
      }));
    }
    return [
      {
        id: 'cms-hero',
        badge: cfg.badgeText || `${liveSettings.tagline.toUpperCase()} • ESTD. ${liveSettings.estdYear}`,
        title: section?.heading || liveSettings.heroTitle || 'Building Knowledge. Shaping Futures.',
        subtitle: section?.subheading || liveSettings.heroSubtitle,
        imageUrl: cfg.imageUrl || liveSettings.heroImageUrl,
        imageMedia: cfg.imageMedia || null,
        primaryCtaLabel: cfg.primaryCtaLabel || liveSettings.heroCtaText || 'Explore Admissions',
        primaryCtaUrl: cfg.primaryCtaUrl || '/admissions',
        secondaryCtaLabel: cfg.secondaryCtaLabel || 'Discover Our Campus',
        secondaryCtaUrl: cfg.secondaryCtaUrl || '#about',
      },
    ];
  }, [bootstrap?.heroBanners, cfg, section, liveSettings]);

  const activeSlide = heroSlides[heroIndex % Math.max(1, heroSlides.length)] || heroSlides[0];
  const highlights =
    Array.isArray(cfg.highlights) && cfg.highlights.length > 0
      ? cfg.highlights
      : ['99.4% Board Pass Rate', '100% Practical Labs', '1:20 Faculty Mentorship'];
  const textAlign = styleCfg.textAlign || 'left';
  const imagePosition = cfg.imagePosition || 'right';

  return (
    <section
      className="pt-12 pb-16 lg:pt-16 lg:pb-24 border-b"
      style={{
        backgroundColor: styleCfg.backgroundColor || 'var(--cms-page-bg, #FFFFFF)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
        color: styleCfg.textColor || 'var(--cms-body-color, #626A73)',
        minHeight: cfg.sectionHeight || undefined,
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className={`lg:col-span-7 space-y-6 ${imagePosition === 'left' ? 'lg:order-2' : ''} ${textAlign === 'center' ? 'text-center' : ''}`}>
            <div className="inline-flex items-center gap-2 bg-[#F7F8FA] border border-[#E8EAED] px-3.5 py-1.5 rounded-full text-xs font-medium text-[#626A73]">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--cms-accent, #2563EB)' }} />
              <span>{activeSlide.badge}</span>
            </div>

            <h1
              className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.12]"
              style={{
                color: styleCfg.headingColor || 'var(--cms-heading-color, #171717)',
                fontFamily: 'var(--cms-heading-font, inherit)',
              }}
            >
              {activeSlide.title}
            </h1>

            <p className="text-base sm:text-lg max-w-xl leading-relaxed" style={{ marginInline: textAlign === 'center' ? 'auto' : undefined }}>
              {activeSlide.subtitle}
            </p>

            <div className={`flex flex-wrap items-center gap-3.5 pt-2 ${textAlign === 'center' ? 'justify-center' : ''}`}>
              <Link to={activeSlide.primaryCtaUrl || '/admissions'} className="shrink-0">
                <Button
                  size="lg"
                  className="font-medium text-sm px-6 py-3 shadow-xs transition-all inline-flex items-center gap-2 whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--cms-btn-bg, #2563EB)',
                    color: 'var(--cms-btn-text, #FFFFFF)',
                    borderRadius: 'var(--cms-btn-radius, 8px)',
                  }}
                >
                  <span>{activeSlide.primaryCtaLabel}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Button>
              </Link>

              {activeSlide.secondaryCtaUrl?.startsWith('#') ? (
                <Button
                  type="button"
                  size="lg"
                  variant="secondary"
                  onClick={() => {
                    const target = activeSlide.secondaryCtaUrl.replace('#', '');
                    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="bg-white hover:bg-[#F7F8FA] text-[#171717] border border-[#E8EAED] font-medium text-sm px-5 py-3"
                  style={{ borderRadius: 'var(--cms-btn-radius, 8px)' }}
                >
                  <span>{activeSlide.secondaryCtaLabel}</span>
                </Button>
              ) : (
                <Link to={activeSlide.secondaryCtaUrl || '/about'}>
                  <Button
                    type="button"
                    size="lg"
                    variant="secondary"
                    className="bg-white hover:bg-[#F7F8FA] text-[#171717] border border-[#E8EAED] font-medium text-sm px-5 py-3"
                    style={{ borderRadius: 'var(--cms-btn-radius, 8px)' }}
                  >
                    <span>{activeSlide.secondaryCtaLabel}</span>
                  </Button>
                </Link>
              )}
            </div>

            <div className={`pt-4 flex flex-wrap items-center gap-6 text-xs ${textAlign === 'center' ? 'justify-center' : ''}`}>
              {highlights.map((pt, idx) => (
                <span key={idx} className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--cms-heading-color, #171717)' }}>
                  <Check className="w-4 h-4" style={{ color: 'var(--cms-accent, #2563EB)' }} />
                  {pt}
                </span>
              ))}
            </div>
          </div>

          <div className={`lg:col-span-5 relative ${imagePosition === 'left' ? 'lg:order-1' : ''}`}>
            <div className="relative overflow-hidden border shadow-sm bg-[#F7F8FA]" style={{ borderRadius: 'var(--cms-card-radius, 16px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
              <ResponsiveCmsImage
                src={activeSlide.imageUrl}
                media={activeSlide.imageMedia}
                imageSettings={cfg.imageCrop ? { fitMode: cfg.imageCrop } : null}
                alt={`${liveSettings.collegeName} Campus`}
                className="w-full h-[420px] sm:h-[460px]"
                priority={true}
              />
              {heroSlides.length > 1 && (
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHeroIndex((i) => (i - 1 + heroSlides.length) % heroSlides.length)}
                    className="p-1.5 rounded-full bg-white/90 text-slate-800 hover:bg-white shadow-xs"
                    aria-label="Previous Hero Slide"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroIndex((i) => (i + 1) % heroSlides.length)}
                    className="p-1.5 rounded-full bg-white/90 text-slate-800 hover:bg-white shadow-xs"
                    aria-label="Next Hero Slide"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="absolute -bottom-5 -left-5 bg-white p-4 rounded-xl border border-[#E8EAED] shadow-md hidden sm:block max-w-[250px]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(37,99,235,0.1)', color: 'var(--cms-accent, #2563EB)' }}>
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#171717]">{cfg.floatingTitle || 'BIE Recognized'}</div>
                  <div className="text-[11px] text-[#626A73]">Board Code: {liveSettings.code}</div>
                </div>
              </div>
              <div className="mt-2 text-[11px] text-[#626A73] border-t border-[#E8EAED] pt-2">
                {cfg.floatingNote || (liveSettings.admissionsOpen ? 'Admissions Open for MPC, BiPC, and CEC streams.' : 'Transparent digital academic tracking.')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
