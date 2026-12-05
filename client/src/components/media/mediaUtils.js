import { env } from '../../config/environment';

const API_ORIGIN = String(env.API_URL || '').replace(/\/api\/v1\/?$/i, '');

/**
 * Resolve any backend-hosted media path (/api/v1/media/serve/...) to the live API origin
 * so Vercel production requests resolve directly to the Render backend without rewriting proxy issues.
 */
export function resolveMediaUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:') || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/api/v1/') || trimmed.startsWith('/uploads/')) {
    return API_ORIGIN ? `${API_ORIGIN}${trimmed}` : trimmed;
  }
  return trimmed;
}

/**
 * Format byte sizes into human-readable MB / KB strings.
 */
export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(value) / Math.log(1024)));
  const scaled = value / 1024 ** idx;
  return `${scaled.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

/**
 * Format focalPoint object into CSS object-position string.
 */
export function formatObjectPosition(focalPoint) {
  const x = Number(focalPoint?.x);
  const y = Number(focalPoint?.y);
  const safeX = Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : 50;
  const safeY = Number.isFinite(y) ? Math.min(100, Math.max(0, y)) : 50;
  return `${safeX}% ${safeY}%`;
}

/**
 * Build responsive WebP and AVIF srcset strings from stored media variants.
 */
export function buildVariantSrcSets(variantUrls = {}) {
  const widths = [
    ['thumbnail', 320],
    ['small', 640],
    ['medium', 1024],
    ['large', 1600],
  ];

  const webpParts = [];
  const avifParts = [];

  for (const [key, width] of widths) {
    if (variantUrls[key]) {
      webpParts.push(`${resolveMediaUrl(variantUrls[key])} ${width}w`);
    }
    const avifKey = `${key}_avif`;
    if (variantUrls[avifKey]) {
      avifParts.push(`${resolveMediaUrl(variantUrls[avifKey])} ${width}w`);
    }
  }

  return {
    webpSrcSet: webpParts.join(', '),
    avifSrcSet: avifParts.join(', '),
  };
}

export const MEDIA_ACCEPTED_EXTENSIONS = '.jpg,.jpeg,.png,.webp,.avif,.svg';
export const MEDIA_ACCEPTED_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/svg+xml',
];
