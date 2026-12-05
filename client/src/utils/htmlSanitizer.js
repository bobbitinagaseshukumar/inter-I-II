/**
 * Lightweight client-side HTML sanitizer (defense-in-depth before dangerouslySetInnerHTML).
 * Strips scripts, iframes, embeds, SVG event handlers, and javascript:/data: URLs.
 */
export function sanitizeRichHtml(rawHtml = '') {
  const html = String(rawHtml || '');
  if (!html) return '';

  return html
    .replace(/<\s*(script|iframe|object|embed|form|input|button|meta|link|base)\b[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|form|input|button|meta|link|base)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:text\/html)[^"']*\2/gi, '$1="#"');
}

export default sanitizeRichHtml;
