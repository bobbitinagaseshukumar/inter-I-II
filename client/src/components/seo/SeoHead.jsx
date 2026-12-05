import { useEffect } from 'react';

function upsertMeta(attrName, attrValue, content) {
  if (typeof document === 'undefined') return;
  const selector = `meta[${attrName}="${attrValue}"]`;
  const existing = [...document.head.querySelectorAll(selector)];
  if (!content) {
    existing.forEach((node) => node.remove());
    return;
  }
  const el = existing[0] || document.createElement('meta');
  el.setAttribute(attrName, attrValue);
  el.setAttribute('content', String(content));
  if (!existing[0]) document.head.appendChild(el);
  for (let i = 1; i < existing.length; i += 1) {
    existing[i].remove();
  }
}

function upsertLink(rel, href) {
  if (typeof document === 'undefined') return;
  const selector = `link[rel="${rel}"]`;
  const existing = [...document.head.querySelectorAll(selector)];
  if (!href) {
    existing.forEach((node) => node.remove());
    return;
  }
  const el = existing[0] || document.createElement('link');
  el.setAttribute('rel', rel);
  el.setAttribute('href', String(href));
  if (!existing[0]) document.head.appendChild(el);
  for (let i = 1; i < existing.length; i += 1) {
    existing[i].remove();
  }
}

function upsertJsonLd(schemas) {
  if (typeof document === 'undefined') return;
  const id = 'apex-structured-data';
  const existing = [...document.head.querySelectorAll(`script[type="application/ld+json"]#${id}`)];
  if (!Array.isArray(schemas) || schemas.length === 0) {
    existing.forEach((node) => node.remove());
    return;
  }
  const el = existing[0] || document.createElement('script');
  el.id = id;
  el.type = 'application/ld+json';
  el.textContent = JSON.stringify(schemas.length === 1 ? schemas[0] : schemas);
  if (!existing[0]) document.head.appendChild(el);
  for (let i = 1; i < existing.length; i += 1) {
    existing[i].remove();
  }
}

export const SeoHead = ({ seoMeta = null, forceNoIndex = false }) => {
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.seoManaged = 'true';
    }
    if (!seoMeta && !forceNoIndex) {
      return () => {
        if (typeof document !== 'undefined') delete document.documentElement.dataset.seoManaged;
      };
    }

    if (forceNoIndex || seoMeta?.isPrivate) {
      if (seoMeta?.title) {
        document.title = seoMeta.title;
      }
      upsertMeta('name', 'robots', 'noindex, nofollow');
      upsertLink('canonical', null);
      upsertJsonLd([]);
      upsertMeta('property', 'og:title', null);
      upsertMeta('property', 'og:description', null);
      upsertMeta('property', 'og:url', null);
      upsertMeta('property', 'og:image', null);
      upsertMeta('name', 'twitter:title', null);
      upsertMeta('name', 'twitter:description', null);
      upsertMeta('name', 'twitter:image', null);
      return;
    }

    if (seoMeta.language && document.documentElement) {
      document.documentElement.lang = seoMeta.language;
    }
    if (seoMeta.title) {
      document.title = seoMeta.title;
    }
    upsertMeta('name', 'description', seoMeta.description);
    upsertMeta('name', 'keywords', seoMeta.keywords);
    upsertMeta('name', 'robots', seoMeta.robots || 'index, follow');
    upsertLink('canonical', seoMeta.canonicalUrl);

    if (seoMeta.faviconUrl) {
      upsertLink('icon', seoMeta.faviconUrl);
    }

    // Open Graph
    upsertMeta('property', 'og:type', seoMeta.og?.type || 'website');
    upsertMeta('property', 'og:title', seoMeta.og?.title || seoMeta.title);
    upsertMeta('property', 'og:description', seoMeta.og?.description || seoMeta.description);
    upsertMeta('property', 'og:url', seoMeta.og?.url || seoMeta.canonicalUrl);
    upsertMeta('property', 'og:image', seoMeta.og?.image);
    upsertMeta('property', 'og:site_name', seoMeta.og?.siteName);

    // Twitter / X Card
    upsertMeta('name', 'twitter:card', seoMeta.twitter?.card || 'summary_large_image');
    upsertMeta('name', 'twitter:title', seoMeta.twitter?.title || seoMeta.title);
    upsertMeta('name', 'twitter:description', seoMeta.twitter?.description || seoMeta.description);
    upsertMeta('name', 'twitter:image', seoMeta.twitter?.image || seoMeta.og?.image);

    // JSON-LD Structured Data
    upsertJsonLd(seoMeta.jsonLd || []);
  }, [seoMeta, forceNoIndex]);

  return null;
};

export default SeoHead;
