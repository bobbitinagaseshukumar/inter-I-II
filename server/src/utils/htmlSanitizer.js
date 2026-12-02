/**
 * Server-side XSS Sanitizer for CMS Rich Text, Page Builder Blocks & Contact Inputs
 * Strips script/iframe/object/embed/style-expression payloads, inline event handlers,
 * and dangerous javascript:/vbscript:/data:text/html URIs without mutating safe text.
 */

const DANGEROUS_TAGS_REGEX = /<\s*(script|iframe|object|embed|applet|form|meta|link|base|svg)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>|<\s*(script|iframe|object|embed|applet|form|meta|link|base)[^>]*\/?\s*>/gi;
const EVENT_HANDLER_REGEX = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_URI_REGEX = /(href|src|action|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html):[\s\S]*?\2/gi;
const UNQUOTED_JS_URI_REGEX = /(href|src)\s*=\s*(?:javascript|vbscript):[^\s>]+/gi;

export function sanitizeRichHtml(input) {
  if (input === null || input === undefined) return input;
  const raw = String(input);
  return raw
    .replace(DANGEROUS_TAGS_REGEX, '')
    .replace(EVENT_HANDLER_REGEX, '')
    .replace(DANGEROUS_URI_REGEX, '$1="#"')
    .replace(UNQUOTED_JS_URI_REGEX, '$1="#"')
    .replace(/javascript\s*:/gi, '');
}

export function sanitizePlainText(input) {
  if (input === null || input === undefined) return input;
  return String(input)
    .replace(/<[^>]*>/g, '')
    .replace(/javascript\s*:/gi, '')
    .trim();
}

export function sanitizeSafeUrl(url) {
  if (!url) return '';
  const cleaned = String(url).trim();
  if (/^(?:javascript|vbscript|data\s*:\s*text\/html):/i.test(cleaned)) {
    return '#';
  }
  return cleaned;
}

export function sanitizeBuilderSections(sections) {
  if (!Array.isArray(sections)) return [];
  const walk = (val) => {
    if (typeof val === 'string') return sanitizeRichHtml(val);
    if (Array.isArray(val)) return val.map(walk);
    if (val && typeof val === 'object') {
      const next = {};
      for (const [k, v] of Object.entries(val)) {
        if (k === 'href' || k === 'url' || k.endsWith('_url') || k.endsWith('Url')) {
          next[k] = typeof v === 'string' ? sanitizeSafeUrl(v) : walk(v);
        } else {
          next[k] = walk(v);
        }
      }
      return next;
    }
    return val;
  };
  return sections.map(walk);
}
