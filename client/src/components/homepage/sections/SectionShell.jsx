import React from 'react';
import { resolveMediaUrl } from '../../media/mediaUtils';

const PADDING_MAP = {
  compact: 'py-8 sm:py-10',
  standard: 'py-12 sm:py-16',
  spacious: 'py-16 sm:py-20',
};

const MARGIN_MAP = {
  none: '',
  sm: 'my-2',
  md: 'my-4',
};

const WIDTH_MAP = {
  narrow: '960px',
  standard: 'var(--cms-max-width, 1280px)',
  wide: '1440px',
  full: '100%',
};

const SHADOW_MAP = {
  none: 'none',
  sm: '0 1px 2px rgba(15, 23, 42, 0.05)',
  md: '0 4px 16px rgba(15, 23, 42, 0.08)',
  lg: '0 12px 32px rgba(15, 23, 42, 0.12)',
};

export const SectionShell = ({ section, id, defaultBg = 'var(--cms-page-bg, #FFFFFF)', children }) => {
  const s = section?.style_config || {};
  const padCls = PADDING_MAP[s.paddingPreset] || PADDING_MAP.standard;
  const marCls = MARGIN_MAP[s.marginPreset] || '';
  const maxWidth = WIDTH_MAP[s.contentWidth] || WIDTH_MAP.standard;
  const textAlign = ['left', 'center', 'right'].includes(s.textAlign) ? s.textAlign : undefined;
  const bgUrl = s.backgroundImage ? resolveMediaUrl(s.backgroundImage) : null;
  const overlayOpacity = Number.isFinite(Number(s.overlayOpacity)) ? Number(s.overlayOpacity) : 0.65;

  const sectionVars = {
    backgroundColor: s.backgroundColor || defaultBg,
    borderColor: s.borderStyle === 'none' ? 'transparent' : 'var(--cms-border-color, #E8EAED)',
    color: s.textColor || 'var(--cms-body-color, #626A73)',
    fontFamily: s.fontFamily || 'var(--cms-body-font, inherit)',
    ...(s.headingColor ? { '--cms-heading-color': s.headingColor } : {}),
    ...(s.textColor ? { '--cms-body-color': s.textColor } : {}),
    ...(s.accentColor ? { '--cms-accent': s.accentColor, '--cms-link-color': s.accentColor } : {}),
    ...(s.cardRadius ? { '--cms-card-radius': s.cardRadius } : {}),
    ...(s.fontFamily ? { '--cms-heading-font': s.fontFamily, '--cms-body-font': s.fontFamily } : {}),
    textAlign,
  };

  return (
    <section
      id={id || section?.section_key}
      className={`relative scroll-mt-20 border-b overflow-hidden ${padCls} ${marCls}`}
      style={sectionVars}
    >
      {bgUrl && (
        <>
          <img
            src={bgUrl}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: s.overlayColor || '#0F172A',
              opacity: Math.max(0, Math.min(0.95, overlayOpacity)),
            }}
          />
        </>
      )}
      <div
        className="relative z-10 mx-auto px-4 sm:px-6 lg:px-8"
        style={{
          maxWidth,
          boxShadow: s.shadowPreset ? SHADOW_MAP[s.shadowPreset] : undefined,
        }}
      >
        {children}
      </div>
    </section>
  );
};

export function getHeadingSizeClass(styleCfg = {}, defaultCls = 'text-3xl sm:text-4xl') {
  if (styleCfg.headingSize === 'sm') return 'text-2xl sm:text-3xl';
  if (styleCfg.headingSize === 'lg') return 'text-4xl sm:text-5xl';
  return defaultCls;
}

export function getBodySizeClass(styleCfg = {}, defaultCls = 'text-sm sm:text-base') {
  if (styleCfg.bodySize === 'sm') return 'text-xs sm:text-sm';
  if (styleCfg.bodySize === 'lg') return 'text-base sm:text-lg';
  return defaultCls;
}

export default SectionShell;
