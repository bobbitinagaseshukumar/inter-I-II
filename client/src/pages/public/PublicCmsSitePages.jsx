import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { sanitizeRichHtml } from '../../utils/htmlSanitizer';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { usePublicCms, useDocumentSeo } from '../../context/PublicCmsContext';
import { fetchCachedPublic, getPublicCachedSnapshot, publicDataCache } from '../../services/cache/publicDataCache';
import ResponsiveCmsImage from '../../components/media/ResponsiveCmsImage';
import { resolveMediaUrl } from '../../components/media/mediaUtils';

export const PublicPageHeader = ({ page, pageConfig = {} }) => {
  const heroBg = pageConfig.headerBackground || pageConfig.heroBackground || '#FFFFFF';
  const heroText = pageConfig.headerTextColor || '#0F172A';
  const alignClass = pageConfig.headerAlignment === 'center' ? 'text-center items-center' : 'text-left items-start';

  return (
    <div className="border-b border-slate-200" style={{ backgroundColor: heroBg, color: heroText }}>
      <div className={`max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 flex flex-col ${alignClass}`}>
        <div className="flex items-center gap-2 text-xs opacity-75 mb-3">
          <Link to="/" className="hover:underline">Home</Link>
          <span>/</span>
          <span className="capitalize font-medium">{page.page_type?.replace('_', ' ') || 'Page'}</span>
          {page.effective_date && (
            <>
              <span>•</span>
              <span>Effective {new Date(page.effective_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
            </>
          )}
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{page.title}</h1>
        {page.summary && (
          <p className={`text-base opacity-80 mt-3 max-w-3xl leading-relaxed ${pageConfig.headerAlignment === 'center' ? 'mx-auto' : ''}`}>
            {page.summary}
          </p>
        )}
        {pageConfig.heroImageUrl && (
          <div className="mt-6 w-full max-h-80 rounded-2xl overflow-hidden border border-slate-200 shadow-xs">
            <ResponsiveCmsImage
              src={pageConfig.heroImageUrl}
              media={pageConfig.heroImageMedia}
              alt={page.title}
              className="w-full h-64 sm:h-80 object-cover"
              loading="eager"
            />
          </div>
        )}
      </div>
    </div>
  );
};

export const DynamicContentBlockRenderer = ({ block, settings, branches, faqs = [], gallery = [], achievements = [], pageConfig = {} }) => {
  if (!block || block.visible === false || block.is_visible === false) return null;
  const type = block.type || 'text_block';
  const style = block.style || {};
  const cardRadius = pageConfig.cardRadius || '14px';

  const sectionWrapperStyle = {
    backgroundColor: style.background || undefined,
    color: style.textColor || undefined,
    paddingTop: style.paddingY || undefined,
    paddingBottom: style.paddingY || undefined,
    borderRadius: style.background ? cardRadius : undefined,
  };

  if (type === 'hero_banner') {
    const bg = style.background || '#0F172A';
    const fg = style.textColor || '#FFFFFF';
    return (
      <div
        className={`rounded-2xl p-8 sm:p-10 mb-8 shadow-xs border border-slate-200/30 ${block.layout === 'centered' ? 'text-center' : ''}`}
        style={{ backgroundColor: bg, color: fg }}
      >
        <div className={`grid grid-cols-1 ${block.imageUrl ? 'lg:grid-cols-12 gap-6 items-center' : ''}`}>
          <div className={block.imageUrl ? 'lg:col-span-7' : ''}>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/15 border border-white/20 mb-3">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" /> {block.badge || 'Official Section'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{block.title}</h2>
            {(block.subtitle || block.body) && (
              <p className="text-sm sm:text-base opacity-90 mt-2.5 max-w-2xl leading-relaxed">
                {block.subtitle || block.body}
              </p>
            )}
            {block.buttonText && block.buttonUrl && (
              <div className="mt-5">
                <Link
                  to={block.buttonUrl}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  {block.buttonText} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
          {block.imageUrl && (
            <div className="lg:col-span-5 rounded-xl overflow-hidden border border-white/20">
              <ResponsiveCmsImage
                src={block.imageUrl}
                media={block.media}
                alt={block.imageAlt || block.title}
                className="w-full h-56 sm:h-64 object-cover"
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (type === 'rich_text_split' || type === 'image_text') {
    const imgRight = block.layout !== 'image_left';
    return (
      <section className="my-8 p-6 sm:p-8 bg-white rounded-2xl border border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center" style={sectionWrapperStyle}>
        <div className={`${block.imageUrl ? 'lg:col-span-7' : 'lg:col-span-12'} ${!imgRight && block.imageUrl ? 'lg:order-2' : ''} space-y-3`}>
          {block.title && <h2 className="text-xl font-bold">{block.title}</h2>}
          {block.subtitle && <p className="text-xs font-semibold text-blue-600 uppercase tracking-wider">{block.subtitle}</p>}
          {block.body && <p className="text-sm opacity-85 leading-relaxed whitespace-pre-line">{block.body}</p>}
          {block.buttonText && block.buttonUrl && (
            <Link to={block.buttonUrl} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
              {block.buttonText} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
        {block.imageUrl && (
          <div className={`lg:col-span-5 ${!imgRight ? 'lg:order-1' : ''}`}>
            <ResponsiveCmsImage
              src={block.imageUrl}
              media={block.media}
              alt={block.imageAlt || block.title || 'Section visual'}
              className="w-full h-56 sm:h-64 rounded-xl object-cover border border-slate-200"
            />
            {block.imageCaption && <p className="text-[11px] text-slate-500 mt-1.5 text-center">{block.imageCaption}</p>}
          </div>
        )}
      </section>
    );
  }

  if (type === 'stats_strip') {
    const stats = block.items?.length ? block.items : settings?.quickStats?.length ? settings.quickStats : [];
    if (!stats.length) return null;
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-8">
        {stats.map((st, idx) => (
          <div key={idx} className="p-5 rounded-xl bg-white border border-slate-200 text-center shadow-xs">
            <div className="text-2xl sm:text-3xl font-extrabold text-blue-700">{st.value}</div>
            <div className="text-xs text-slate-600 mt-1 font-medium">{st.label}</div>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'vision_mission_sync') {
    return (
      <section className="my-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-blue-600">Institutional Vision</div>
          <h3 className="text-lg font-bold text-slate-900">Our Vision Statement</h3>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {settings?.visionText || 'Empowering students with foundational clarity, character, and discipline.'}
          </p>
        </div>
        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-600">Institutional Mission</div>
          <h3 className="text-lg font-bold text-slate-900">Our Mission Statement</h3>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {settings?.missionText || 'Delivering consistent teaching, regular formative evaluation, and personal mentorship.'}
          </p>
        </div>
      </section>
    );
  }

  if (type === 'feature_cards') {
    const colsClass = block.columns === 2 ? 'md:grid-cols-2' : block.columns === 4 ? 'md:grid-cols-4' : 'md:grid-cols-3';
    return (
      <section className="my-8" style={sectionWrapperStyle}>
        {block.title && <h2 className="text-xl font-bold text-slate-900 mb-4">{block.title}</h2>}
        <div className={`grid grid-cols-1 ${colsClass} gap-5`}>
          {(block.items || []).map((item, idx) => (
            <div key={idx} className="p-6 bg-white border border-slate-200 shadow-xs hover:border-blue-300 transition-colors" style={{ borderRadius: cardRadius }}>
              {item.imageUrl ? (
                <ResponsiveCmsImage src={item.imageUrl} media={item.media} alt={item.title} className="w-full h-36 rounded-lg object-cover mb-3" />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              )}
              <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (type === 'bullet_list') {
    return (
      <section className="my-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8" style={sectionWrapperStyle}>
        {block.title && <h2 className="text-xl font-bold text-slate-900 mb-4">{block.title}</h2>}
        <ul className="space-y-2.5 text-sm text-slate-700">
          {(block.items || []).map((line, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{typeof line === 'string' ? line : line.title || line.text}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (type === 'leadership_showcase') {
    return (
      <section className="my-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-xs flex gap-4 items-start">
          {settings?.chairmanPhotoUrl && (
            <ResponsiveCmsImage src={resolveMediaUrl(settings.chairmanPhotoUrl)} alt={settings?.chairmanName || 'Chairman'} className="w-16 h-16 rounded-xl object-cover shrink-0 border" />
          )}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-1">Chairman&apos;s Message</div>
            <h3 className="text-lg font-bold text-slate-900">{settings?.chairmanName || 'Honorable Chairman'}</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">{settings?.chairmanMessage || ''}</p>
          </div>
        </div>
        <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-xs flex gap-4 items-start">
          {settings?.principalPhotoUrl && (
            <ResponsiveCmsImage src={resolveMediaUrl(settings.principalPhotoUrl)} alt={settings?.principalName || 'Principal'} className="w-16 h-16 rounded-xl object-cover shrink-0 border" />
          )}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-1">Principal&apos;s Desk</div>
            <h3 className="text-lg font-bold text-slate-900">{settings?.principalName || 'College Principal'}</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">{settings?.principalMessage || ''}</p>
          </div>
        </div>
      </section>
    );
  }

  if (type === 'leadership_directory') {
    const profiles = (settings?.leadershipProfiles || [])
      .filter((p) => p && p.visible !== false)
      .sort((a, b) => (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0));
    if (!profiles.length) return null;
    return (
      <section className="my-8">
        {block.title && <h2 className="text-xl font-bold text-slate-900 mb-4">{block.title}</h2>}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {profiles.map((p, idx) => (
            <div key={idx} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
              <div className="flex items-center gap-3">
                {p.photoUrl ? (
                  <ResponsiveCmsImage src={resolveMediaUrl(p.photoUrl)} alt={p.name} className="w-14 h-14 rounded-full object-cover border" />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center font-bold">{p.name?.[0] || 'L'}</div>
                )}
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{p.name}</h3>
                  <div className="text-xs text-blue-600 font-semibold">{p.designation}</div>
                  {p.qualifications && <div className="text-[11px] text-slate-500">{p.qualifications}</div>}
                </div>
              </div>
              {p.biography && <p className="text-xs text-slate-600 leading-relaxed">{p.biography}</p>}
              {p.responsibilities && <p className="text-[11px] text-slate-500"><strong>Scope:</strong> {p.responsibilities}</p>}
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (type === 'facilities_showcase') {
    const facilities = block.items?.length ? block.items : settings?.facilitiesShowcase?.length ? settings.facilitiesShowcase : [];
    if (!facilities.length) return null;
    return (
      <section className="my-8">
        {block.title && <h2 className="text-xl font-bold text-slate-900 mb-4">{block.title}</h2>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {facilities.map((fac, idx) => (
            <div key={idx} className="p-6 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-3">
              {fac.imageUrl && (
                <ResponsiveCmsImage src={resolveMediaUrl(fac.imageUrl)} media={fac.media} alt={fac.title} className="w-full h-44 rounded-xl object-cover" />
              )}
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <FlaskConical className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-slate-900">{fac.title}</h3>
                    {fac.metric && <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">{fac.metric}</span>}
                  </div>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{fac.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (type === 'branches_showcase') {
    return (
      <section className="my-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-slate-900">{block.title || 'Academic Branches'}</h2>
          <Link to="/branches" className="text-sm font-semibold text-blue-600 hover:underline flex items-center gap-1">
            Explore all branches <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(branches || []).map((b) => (
            <Link key={b.id} to={`/academics/branches/${b.slug}`} className="p-5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:shadow-sm transition-all">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">{b.code}</span>
              <h3 className="text-base font-bold text-slate-900 mt-1">{b.display_name || b.name}</h3>
              <p className="text-xs text-slate-600 mt-2 line-clamp-3">{b.public_summary || b.description}</p>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Intake: {b.seat_capacity || 120}</span>
                <span className="text-blue-600 font-semibold">View details →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    );
  }

  if (type === 'gallery_strip' && gallery.length > 0) {
    return (
      <section className="my-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-slate-900">{block.title || 'Campus Gallery'}</h2>
          <Link to="/gallery" className="text-xs font-semibold text-blue-600 hover:underline">Open Full Gallery →</Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {gallery.slice(0, 6).map((a) => (
            <Link key={a.id} to={`/gallery/${a.slug}`} className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-blue-400">
              {a.cover_image_url && <ResponsiveCmsImage src={a.cover_image_url} alt={a.title} className="w-full h-40 object-cover" />}
              <div className="p-3">
                <div className="text-xs font-bold text-slate-900">{a.title}</div>
                <div className="text-[11px] text-slate-500">{a.category}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    );
  }

  if (type === 'achievements_feed' && achievements.length > 0) {
    return (
      <section className="my-8">
        <h2 className="text-xl font-bold text-slate-900 mb-4">{block.title || 'Institutional Achievements'}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {achievements.slice(0, 6).map((a) => (
            <div key={a.id} className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
              <div className="text-xs font-bold text-amber-700">{a.category || 'Recognition'}</div>
              <div className="text-sm font-bold text-slate-900">{a.achievement_title || a.title}</div>
              {a.description && <p className="text-xs text-slate-600">{a.description}</p>}
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (type === 'events_feed') {
    return (
      <section className="my-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-slate-900">{block.title || 'Campus Events'}</h2>
          <Link to="/events" className="text-xs font-semibold text-blue-600 hover:underline">All Events →</Link>
        </div>
      </section>
    );
  }

  if (type === 'faq_list' && faqs.length > 0) {
    return (
      <section className="my-8 space-y-2">
        <h2 className="text-xl font-bold text-slate-900 mb-3">{block.title || 'Frequently Asked Questions'}</h2>
        {faqs.slice(0, 8).map((f) => (
          <details key={f.id} className="bg-white rounded-xl border border-slate-200 p-4">
            <summary className="text-sm font-bold text-slate-900 cursor-pointer">{f.question}</summary>
            <div className="text-xs text-slate-600 mt-2 leading-relaxed" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(f.answer_html) }} />
          </details>
        ))}
      </section>
    );
  }

  if (type === 'cta_banner') {
    return (
      <section className="my-8 p-6 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4" style={sectionWrapperStyle}>
        <div>
          <h3 className="text-base font-bold text-slate-900">{block.title}</h3>
          {block.body && <p className="text-xs text-slate-600 mt-1">{block.body}</p>}
        </div>
        {block.buttonText && block.buttonUrl && (
          <Link to={block.buttonUrl} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0">
            {block.buttonText}
          </Link>
        )}
      </section>
    );
  }

  return (
    <section className="p-6 rounded-xl bg-white border border-slate-200 my-6 space-y-2" style={sectionWrapperStyle}>
      {block.title && <h3 className="text-lg font-bold">{block.title}</h3>}
      {block.subtitle && <p className="text-xs text-blue-600 font-semibold">{block.subtitle}</p>}
      {block.imageUrl && (
        <ResponsiveCmsImage src={block.imageUrl} media={block.media} alt={block.imageAlt || block.title} className="w-full max-h-80 rounded-xl object-cover my-3" />
      )}
      {block.body && <p className="text-sm opacity-85 leading-relaxed whitespace-pre-line">{block.body}</p>}
      {block.buttonText && block.buttonUrl && (
        <div className="pt-2">
          <Link to={block.buttonUrl} className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline">
            {block.buttonText} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}
    </section>
  );
};

export const PublicPageRenderer = ({ page, bootstrap, branches = [], faqs = [], achievements = [] }) => {
  const pageConfig = page?.page_configuration || {};
  const sections = (Array.isArray(page?.sections_json) ? page.sections_json : [])
    .filter((s) => s && s.visible !== false && s.is_visible !== false)
    .sort((a, b) => (Number(a.display_order) || 999) - (Number(b.display_order) || 999));

  const wrapperStyle = {
    backgroundColor: pageConfig.pageBackground || '#F8FAFC',
    color: pageConfig.textColor || '#0F172A',
    fontFamily: pageConfig.fontFamily || undefined,
  };
  const maxWidth = pageConfig.contentWidth === 'full' ? '1440px' : pageConfig.contentWidth === 'narrow' ? '900px' : '1152px';

  return (
    <div className="min-h-[70vh]" style={wrapperStyle}>
      <PublicPageHeader page={page} pageConfig={pageConfig} />

      <div className="mx-auto px-4 sm:px-6 lg:px-8 py-10" style={{ maxWidth }}>
        {sections.map((block, idx) => (
          <DynamicContentBlockRenderer
            key={block.id || idx}
            block={block}
            settings={bootstrap?.settings}
            branches={branches}
            faqs={faqs}
            gallery={bootstrap?.galleryAlbums || []}
            achievements={achievements}
            pageConfig={pageConfig}
          />
        ))}

        {page.content_html && (
          <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs prose prose-slate max-w-none prose-headings:font-bold prose-a:text-blue-600">
            <div dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(page.content_html) }} />
          </article>
        )}

        {pageConfig.showAdmissionBanner !== false && page.page_type !== 'legal' && (
          <div className="mt-10 p-6 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <GraduationCap className="w-8 h-8 text-blue-600 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">Admissions &amp; Academic Guidance</h3>
                <p className="text-xs text-slate-600">Apply online or contact our campus counselors for stream and scholarship details.</p>
              </div>
            </div>
            <div className="flex gap-2.5 shrink-0">
              <Link to="/admissions/apply" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
                Apply Online
              </Link>
              <Link to="/contact" className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold">
                Contact Us
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const CmsDynamicPage = ({ fixedSlug }) => {
  const params = useParams();
  const slug = fixedSlug || params.slug || 'about';
  const { bootstrap } = usePublicCms();

  const POLICY_FALLBACKS = {
    'anti-ragging': {
      title: 'Zero-Tolerance Anti-Ragging Policy',
      summary: 'Institutional charter ensuring safe, respectful, and inclusive intermediate campus conduct.',
      page_type: 'legal',
      content_html:
        '<h2>Institutional Anti-Ragging Commitment</h2><p>Our college maintains a strict zero-tolerance policy toward ragging, harassment, or intimidation in any form across classrooms, laboratories, corridors, transport, and digital platforms.</p><h3>24/7 Grievance & Helpline Support</h3><p>Students and parents may report concerns confidentially through the Student Grievance Redressal desk or directly to the Principal and Anti-Ragging Squad.</p>',
      sections_json: [],
    },
    'code-of-conduct': {
      title: 'Student Code of Conduct & Academic Integrity',
      summary: 'Attendance standards, laboratory safety discipline, examination ethics, and campus community values.',
      page_type: 'legal',
      content_html:
        '<h2>Campus Conduct & Academic Ethics</h2><p>Scholars are expected to maintain regular class and practical laboratory attendance, uphold examination integrity, respect faculty and peers, and preserve institutional property.</p>',
      sections_json: [],
    },
  };

  const endpoint = `/public/pages/${encodeURIComponent(slug)}`;
  const [page, setPage] = useState(() => getPublicCachedSnapshot(endpoint));
  const [branches, setBranches] = useState(() => bootstrap?.branches || getPublicCachedSnapshot('/public/branches') || []);
  const [faqs, setFaqs] = useState(() => bootstrap?.faqs || getPublicCachedSnapshot('/public/faqs') || []);
  const [achievements, setAchievements] = useState(() => getPublicCachedSnapshot('/public/achievements')?.publications || []);
  const [loading, setLoading] = useState(() => !getPublicCachedSnapshot(endpoint));
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async (forceRefresh = false) => {
      if (!getPublicCachedSnapshot(endpoint)) setLoading(true);
      setError('');
      try {
        const [pageRes, brRes, faqRes, achRes] = await Promise.allSettled([
          fetchCachedPublic(endpoint, { ttlMs: 120_000, forceRefresh }),
          branches.length ? Promise.resolve(branches) : fetchCachedPublic('/public/branches', { ttlMs: 120_000 }),
          faqs.length ? Promise.resolve(faqs) : fetchCachedPublic('/public/faqs', { ttlMs: 120_000 }),
          fetchCachedPublic('/public/achievements', { ttlMs: 120_000 }),
        ]);
        if (!active) return;
        if (pageRes.status === 'fulfilled' && pageRes.value) {
          setPage(pageRes.value);
        } else if (POLICY_FALLBACKS[slug]) {
          setPage({ slug, ...POLICY_FALLBACKS[slug] });
        } else {
          setPage(null);
          setError('The requested page is not published or could not be found.');
        }
        if (brRes.status === 'fulfilled' && Array.isArray(brRes.value)) setBranches(brRes.value);
        if (faqRes.status === 'fulfilled' && Array.isArray(faqRes.value)) setFaqs(faqRes.value);
        if (achRes.status === 'fulfilled' && Array.isArray(achRes.value?.publications)) setAchievements(achRes.value.publications);
      } finally {
        if (active) setLoading(false);
      }
    };
    load(false);
    const unsub = publicDataCache.subscribe((evt) => {
      if (evt.type === 'version_bumped') load(true);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [endpoint]);

  useDocumentSeo({
    title: page?.seo_title || (page?.title ? `${page.title} | ${bootstrap?.settings?.collegeName || 'College Portal'}` : undefined),
    description: page?.seo_description || page?.summary,
    noIndex: Boolean(page?.no_index),
  });

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-64 bg-slate-200 rounded" />
          <div className="h-4 w-full bg-slate-100 rounded" />
          <div className="h-48 w-full bg-slate-100 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !page) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-slate-400 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-900">Page Not Available</h1>
        <p className="text-sm text-slate-600">{error || 'This page does not exist or has been unpublished.'}</p>
        <Link to="/" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold">
          Return to Homepage <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return <PublicPageRenderer page={page} bootstrap={bootstrap} branches={branches} faqs={faqs} achievements={achievements} />;
};

export default CmsDynamicPage;
