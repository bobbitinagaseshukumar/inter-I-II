import React from 'react';
import { buildVariantSrcSets, formatObjectPosition, resolveMediaUrl } from './mediaUtils';

const FALLBACK_SVG_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='500' viewBox='0 0 800 500'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23f1f5f9'/%3E%3Cstop offset='100%25' stop-color='%23e2e8f0'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='500' fill='url(%23g)'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2364748b' font-family='sans-serif' font-size='18'%3EInstitutional Campus Media%3C/text%3E%3C/svg%3E";

const ASPECT_CLASS_MAP = {
  auto: '',
  '16/9': 'aspect-video',
  '4/3': 'aspect-[4/3]',
  '3/4': 'aspect-[3/4]',
  '1/1': 'aspect-square',
  '21/9': 'aspect-[21/9]',
};

/**
 * Renders any CMS image with responsive srcset (AVIF + WebP fallback),
 * explicit focal point object-position, fit mode, aspect ratio, and CLS-safe dimensions.
 */
export const ResponsiveCmsImage = ({
  src,
  media = null,
  imageSettings = null,
  alt,
  className = '',
  style = {},
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 960px',
  priority = false,
  fallbackSrc = '',
}) => {
  const merged = media && typeof media === 'object' ? media : {};
  const variantUrls = merged.variantUrls || {};
  const { webpSrcSet, avifSrcSet } = buildVariantSrcSets(variantUrls);

  const primarySrc =
    resolveMediaUrl(merged.url || variantUrls.large || variantUrls.medium || variantUrls.original || src || fallbackSrc);

  const fitMode = imageSettings?.fitMode || merged.fitMode || 'cover';
  const focalPoint = imageSettings?.focalPoint || merged.focalPoint || { x: 50, y: 50 };
  const loadingPriority = imageSettings?.loadingPriority || (priority ? 'eager' : 'lazy');
  const resolvedAlt = imageSettings?.altText || merged.altText || alt || 'Institutional image';
  const aspectRatio = imageSettings?.aspectRatio || merged.aspectRatio;
  const aspectCls = aspectRatio && ASPECT_CLASS_MAP[aspectRatio] ? ASPECT_CLASS_MAP[aspectRatio] : '';

  const imgStyle = {
    objectFit: fitMode,
    objectPosition: formatObjectPosition(focalPoint),
    ...style,
  };

  if (!primarySrc) return null;

  const imgProps = {
    src: primarySrc,
    alt: resolvedAlt,
    className: `${aspectCls} ${className}`.trim(),
    style: imgStyle,
    loading: loadingPriority,
    decoding: loadingPriority === 'eager' ? 'sync' : 'async',
    fetchPriority: loadingPriority === 'eager' ? 'high' : undefined,
    width: merged.width || undefined,
    height: merged.height || undefined,
    onError: (e) => {
      if (e.currentTarget.dataset.fallbackApplied === 'true') return;
      e.currentTarget.dataset.fallbackApplied = 'true';
      const resolvedFallback = fallbackSrc ? resolveMediaUrl(fallbackSrc) : '';
      e.currentTarget.src =
        resolvedFallback && e.currentTarget.src !== resolvedFallback ? resolvedFallback : FALLBACK_SVG_PLACEHOLDER;
    },
  };

  if (avifSrcSet || webpSrcSet) {
    return (
      <picture className="contents">
        {avifSrcSet && <source type="image/avif" srcSet={avifSrcSet} sizes={sizes} />}
        {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />}
        <img {...imgProps} />
      </picture>
    );
  }

  return <img {...imgProps} />;
};

export default ResponsiveCmsImage;
