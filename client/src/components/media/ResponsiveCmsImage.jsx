import React from 'react';
import { buildVariantSrcSets, formatObjectPosition, resolveMediaUrl } from './mediaUtils';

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
    onError: fallbackSrc
      ? (e) => {
          const resolvedFallback = resolveMediaUrl(fallbackSrc);
          if (resolvedFallback && e.currentTarget.src !== resolvedFallback) {
            e.currentTarget.src = resolvedFallback;
          }
        }
      : undefined,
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
