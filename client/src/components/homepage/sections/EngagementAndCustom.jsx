import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { Button } from '../../ui/Button/Button';
import apiClient from '../../../api/client';
import { resolveMediaUrl } from '../../media/mediaUtils';
import ResponsiveCmsImage from '../../media/ResponsiveCmsImage';
import SectionShell from './SectionShell';

export const AdmissionCTASection = ({ section, liveSettings }) => {
  const cfg = section?.section_config || {};
  const adm = liveSettings.admissionsBannerConfig || {};
  if (adm.enabled === false) return null;

  return (
    <section
      id="admissions-cta"
      className="scroll-mt-20 py-20 border-b"
      style={{
        backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-page-bg, #FFFFFF)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div
          className="p-8 sm:p-12 border bg-[#F7F8FA]"
          style={{
            borderRadius: 'var(--cms-card-radius, 16px)',
            borderColor: 'var(--cms-border-color, #E8EAED)',
            backgroundImage: cfg.backgroundImage ? `url(${resolveMediaUrl(cfg.backgroundImage)})` : undefined,
            backgroundSize: cfg.backgroundImageMedia?.fitMode || 'cover',
            backgroundPosition: cfg.backgroundImageMedia?.focalPoint ? `${cfg.backgroundImageMedia.focalPoint.x}% ${cfg.backgroundImageMedia.focalPoint.y}%` : 'center',
          }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                {adm.badge || cfg.eyebrow || 'Admissions 2026–2027'}
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight" style={{ color: 'var(--cms-heading-color, #171717)' }}>
                {section?.heading || adm.headline || 'Your Future Starts With the Right Choice.'}
              </h2>
              <p className="text-sm text-[#626A73] max-w-xl leading-relaxed">
                {section?.subheading || adm.subtext || 'Admissions open for Intermediate streams with merit scholarships.'}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link to={cfg.ctaUrl || adm.ctaUrl || '/admissions/apply'}>
                  <Button
                    size="lg"
                    className="font-medium text-xs px-6 py-3 shadow-xs"
                    style={{
                      backgroundColor: 'var(--cms-btn-bg, #2563EB)',
                      color: 'var(--cms-btn-text, #FFFFFF)',
                      borderRadius: 'var(--cms-btn-radius, 8px)',
                    }}
                  >
                    {cfg.ctaLabel || adm.ctaLabel || 'Apply Online Now'}
                  </Button>
                </Link>
                <a
                  href={adm.secondaryUrl || '#contact'}
                  className="px-5 py-3 border border-[#E8EAED] bg-white hover:bg-[#F7F8FA] text-[#171717] text-xs font-medium transition-colors"
                  style={{ borderRadius: 'var(--cms-btn-radius, 8px)' }}
                >
                  {adm.secondaryLabel || 'Schedule Campus Visit'}
                </a>
              </div>
            </div>
            <div className="lg:col-span-4 bg-white p-6 rounded-xl border border-[#E8EAED] space-y-3">
              <div className="text-xs font-bold text-[#171717]">{cfg.helplineTitle || 'Admissions Helpline'}</div>
              <div className="text-sm font-bold" style={{ color: 'var(--cms-accent, #2563EB)' }}>{liveSettings.admissionPhone}</div>
              <div className="text-xs text-[#626A73]">{liveSettings.admissionEmail}</div>
              <div className="text-[11px] text-[#626A73] border-t border-[#E8EAED] pt-2">
                {liveSettings.officeHours}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const ContactSection = ({ section, liveSettings, branches, isPreview = false }) => {
  const cfg = section?.section_config || {};
  const [visitSubmitted, setVisitSubmitted] = useState(null);
  const [visitSubmitting, setVisitSubmitting] = useState(false);
  const [visitError, setVisitError] = useState('');
  const [visitForm, setVisitForm] = useState({ name: '', phone: '', email: '', stream: '', visitDate: '' });

  useEffect(() => {
    if (!visitForm.stream && branches?.length > 0) {
      setVisitForm((prev) => ({ ...prev, stream: `${branches[0].code} (${branches[0].name})` }));
    }
  }, [branches, visitForm.stream]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isPreview) return;
    setVisitSubmitting(true);
    setVisitError('');
    try {
      const res = await apiClient.post('/public/contact', {
        full_name: visitForm.name,
        email: visitForm.email || 'visitor@collegeportal.edu',
        phone: visitForm.phone,
        enquiry_type: 'admission',
        branch_interested: visitForm.stream || 'General Intermediate',
        subject: `Campus Visit Request — ${visitForm.stream || 'Campus Tour'}`,
        message: `Requested campus tour on ${visitForm.visitDate || 'earliest convenient date'} for ${visitForm.stream || 'General Intermediate'}.`,
      });
      setVisitSubmitted(res?.data?.reference_number || 'CONFIRMED');
      setVisitForm({ name: '', phone: '', email: '', stream: visitForm.stream, visitDate: '' });
    } catch (err) {
      setVisitError(err?.response?.data?.message || err?.message || 'Unable to submit tour request right now.');
    } finally {
      setVisitSubmitting(false);
    }
  };

  return (
    <section
      id="contact"
      className="scroll-mt-20 py-20"
      style={{ backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-page-bg, #FFFFFF)' }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div className="text-center max-w-xl mx-auto mb-12">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || 'Connect With Us'}
          </span>
          <h2 className="text-3xl font-bold tracking-tight mt-1.5" style={{ color: 'var(--cms-heading-color, #171717)' }}>
            {section?.heading || 'Visit Our Campus'}
          </h2>
          <p className="text-sm text-[#626A73] mt-1.5">
            {section?.subheading || 'Experience our laboratories, browse the central library, and meet our counselors.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 p-6 border border-[#E8EAED] bg-[#F7F8FA] space-y-5" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
            <h3 className="text-base font-bold text-[#171717]">Campus Office</h3>
            <div className="space-y-3 text-xs text-[#626A73]">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--cms-accent, #2563EB)' }} />
                <span>{liveSettings.collegeName}, {liveSettings.address}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 shrink-0" style={{ color: 'var(--cms-accent, #2563EB)' }} />
                <span>{liveSettings.phone}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 shrink-0" style={{ color: 'var(--cms-accent, #2563EB)' }} />
                <span>{liveSettings.email}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--cms-accent, #2563EB)' }} />
                <span>{liveSettings.officeHours}</span>
              </div>
            </div>
            {cfg.campusPhotoUrl && (
              <div className="overflow-hidden rounded-xl border border-[#E8EAED] h-40 bg-slate-100">
                <ResponsiveCmsImage src={cfg.campusPhotoUrl} media={cfg.campusPhotoMedia} alt={`${liveSettings.collegeName} Campus`} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="pt-2 border-t border-[#E8EAED] flex flex-wrap gap-3">
              <a
                href={liveSettings.campusMapEmbedUrl || 'https://maps.google.com'}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                style={{ color: 'var(--cms-link-color, #2563EB)' }}
              >
                <span>Open Directions / Map</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 border border-[#E8EAED] bg-white shadow-xs" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
            <h3 className="text-base font-bold text-[#171717]">{cfg.formTitle || 'Schedule a Campus Tour'}</h3>
            <p className="text-xs text-[#626A73] mt-1 mb-6">
              {cfg.formSubtitle || 'Our admissions coordinator will contact you to confirm your visit slot.'}
            </p>
            {visitSubmitted ? (
              <div className="p-5 rounded-lg bg-emerald-50 border border-emerald-200 text-center space-y-1.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <h4 className="text-sm font-bold text-emerald-900">Tour Request Received</h4>
                <p className="text-xs text-emerald-700">
                  Reference Code: <span className="font-mono font-bold">{visitSubmitted}</span>
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {visitError && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{visitError}</div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input type="text" required placeholder="Student / Parent Name *" value={visitForm.name} onChange={(e) => setVisitForm({ ...visitForm, name: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8EAED] text-xs" />
                  <input type="tel" required placeholder="Phone Number *" value={visitForm.phone} onChange={(e) => setVisitForm({ ...visitForm, phone: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8EAED] text-xs" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <select value={visitForm.stream} onChange={(e) => setVisitForm({ ...visitForm, stream: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8EAED] text-xs bg-white">
                    {(branches?.length ? branches : [{ id: 'mpc', code: 'MPC', name: 'Mathematics, Physics & Chemistry' }]).map((br) => (
                      <option key={br.id} value={`${br.code} (${br.name})`}>{br.code} — {br.name}</option>
                    ))}
                  </select>
                  <input type="date" value={visitForm.visitDate} onChange={(e) => setVisitForm({ ...visitForm, visitDate: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8EAED] text-xs bg-white" />
                </div>
                <Button
                  type="submit"
                  disabled={visitSubmitting}
                  size="md"
                  style={{ backgroundColor: 'var(--cms-btn-bg, #2563EB)', color: 'var(--cms-btn-text, #FFFFFF)', borderRadius: 'var(--cms-btn-radius, 8px)' }}
                  className="font-medium text-xs px-6 py-2.5"
                >
                  {visitSubmitting ? 'Submitting...' : cfg.ctaLabel || 'Confirm Tour Request'}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

function renderCustomBlock(block, idx, { bootstrap, bundle }) {
  const c = block.content || {};
  const bStyle = block.style || {};
  if (block.is_visible === false) return null;

  const wrapperStyle = {
    backgroundColor: bStyle.backgroundColor || undefined,
    color: bStyle.textColor || undefined,
    textAlign: bStyle.textAlign || undefined,
  };

  switch (block.block_type) {
    case 'heading':
      return (
        <div key={block.id || idx} style={wrapperStyle} className="space-y-1">
          {c.eyebrow && <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>{c.eyebrow}</span>}
          <h3 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ color: bStyle.headingColor || 'var(--cms-heading-color, #171717)' }}>{c.text || c.heading || 'Section Heading'}</h3>
        </div>
      );
    case 'paragraph':
      return (
        <div key={block.id || idx} style={wrapperStyle} className="text-sm leading-relaxed max-w-4xl">
          {c.html ? <div dangerouslySetInnerHTML={{ __html: c.html }} /> : <p className="whitespace-pre-line">{c.text || ''}</p>}
        </div>
      );
    case 'image':
      return c.imageUrl ? (
        <figure key={block.id || idx} className="overflow-hidden border bg-slate-50" style={{ borderRadius: 'var(--cms-card-radius, 14px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
          <ResponsiveCmsImage src={c.imageUrl} media={c.imageMedia} alt={c.alt || c.caption || 'Campus image'} className="w-full max-h-[440px] object-cover" />
          {c.caption && <figcaption className="px-4 py-2 text-xs text-[#626A73] border-t border-[#E8EAED]">{c.caption}</figcaption>}
        </figure>
      ) : null;
    case 'image_text': {
      const rightImg = c.imagePosition === 'right';
      return (
        <div key={block.id || idx} style={wrapperStyle} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {c.imageUrl && (
            <div className={`lg:col-span-5 ${rightImg ? 'lg:order-2' : ''} overflow-hidden border bg-slate-50`} style={{ borderRadius: 'var(--cms-card-radius, 14px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
              <ResponsiveCmsImage src={c.imageUrl} media={c.imageMedia} alt={c.heading || 'Feature media'} className="w-full h-72 object-cover" />
            </div>
          )}
          <div className={`${c.imageUrl ? `lg:col-span-7 ${rightImg ? 'lg:order-1' : ''}` : 'lg:col-span-12'} space-y-3`}>
            {c.heading && <h3 className="text-xl font-bold" style={{ color: bStyle.headingColor || 'var(--cms-heading-color, #171717)' }}>{c.heading}</h3>}
            {c.text && <p className="text-sm leading-relaxed whitespace-pre-line">{c.text}</p>}
            {c.ctaLabel && (
              <Link to={c.ctaUrl || '/admissions'} className="inline-flex items-center px-4 py-2 text-xs font-semibold" style={{ backgroundColor: 'var(--cms-btn-bg, #2563EB)', color: 'var(--cms-btn-text, #FFFFFF)', borderRadius: 'var(--cms-btn-radius, 8px)' }}>
                {c.ctaLabel}
              </Link>
            )}
          </div>
        </div>
      );
    }
    case 'button':
      return (
        <div key={block.id || idx} style={wrapperStyle}>
          <Link to={c.url || '/admissions'} className="inline-flex items-center px-5 py-2.5 text-xs font-semibold" style={{ backgroundColor: 'var(--cms-btn-bg, #2563EB)', color: 'var(--cms-btn-text, #FFFFFF)', borderRadius: 'var(--cms-btn-radius, 8px)' }}>
            {c.label || 'Learn More'}
          </Link>
        </div>
      );
    case 'statistics':
      return (
        <div key={block.id || idx} className="grid grid-cols-2 md:grid-cols-4 gap-5 text-center">
          {(Array.isArray(c.items) ? c.items : []).map((st, sIdx) => (
            <div key={sIdx} className="p-4 border border-[#E8EAED] bg-[#F7F8FA]" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
              <div className="text-2xl sm:text-3xl font-extrabold" style={{ color: 'var(--cms-accent, #2563EB)' }}>{st.value}</div>
              <div className="text-xs font-medium text-[#626A73] mt-1">{st.label}</div>
            </div>
          ))}
        </div>
      );
    case 'card_grid':
    case 'feature_grid':
      return (
        <div key={block.id || idx} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {(Array.isArray(c.items) ? c.items : []).map((it, cIdx) => (
            <div key={cIdx} className="p-5 bg-white border border-[#E8EAED] space-y-2" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
              {it.imageUrl && <ResponsiveCmsImage src={it.imageUrl} media={it.imageMedia} alt={it.title} className="w-full h-36 object-cover rounded-lg mb-2" />}
              {it.title && <h4 className="text-sm font-bold text-[#171717]">{it.title}</h4>}
              {it.description && <p className="text-xs text-[#626A73]">{it.description}</p>}
              {it.url && (
                <Link to={it.url} className="inline-block text-xs font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                  {it.linkLabel || 'Explore'} →
                </Link>
              )}
            </div>
          ))}
        </div>
      );
    case 'gallery':
      return (
        <div key={block.id || idx} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {(Array.isArray(c.images) ? c.images : []).map((img, gIdx) => (
            <div key={gIdx} className="overflow-hidden border border-[#E8EAED] bg-slate-100 h-40" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
              <ResponsiveCmsImage src={img.url || img.imageUrl} media={img.imageMedia} alt={img.caption || 'Gallery'} className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      );
    case 'video_embed':
      return c.videoUrl ? (
        <div key={block.id || idx} className="space-y-2">
          <div className="aspect-video w-full max-w-3xl mx-auto overflow-hidden border border-[#E8EAED] bg-black" style={{ borderRadius: 'var(--cms-card-radius, 14px)' }}>
            <iframe
              src={c.videoUrl}
              title={c.title || 'Institutional video'}
              className="w-full h-full"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          {c.caption && <p className="text-xs text-center text-[#626A73]">{c.caption}</p>}
        </div>
      ) : null;
    case 'download_list': {
      const docs = (Array.isArray(c.items) && c.items.length > 0 ? c.items : bootstrap?.publicDocuments || []).slice(0, 6);
      return (
        <div key={block.id || idx} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {docs.map((doc, dIdx) => (
            <a key={dIdx} href={doc.file_url || doc.url || '#'} target="_blank" rel="noreferrer" className="p-4 border border-[#E8EAED] bg-[#F7F8FA] flex items-center justify-between text-xs font-semibold hover:border-blue-400" style={{ borderRadius: 'var(--cms-card-radius, 10px)' }}>
              <span className="text-[#171717]">{doc.title}</span>
              <span style={{ color: 'var(--cms-accent, #2563EB)' }}>Download ({doc.file_size_label || 'PDF'}) →</span>
            </a>
          ))}
        </div>
      );
    }
    case 'link_list':
      return (
        <div key={block.id || idx} className="flex flex-wrap gap-3">
          {(Array.isArray(c.items) ? c.items : []).map((lnk, lIdx) => (
            <Link key={lIdx} to={lnk.url || '/'} className="px-4 py-2 border border-[#E8EAED] bg-[#F7F8FA] hover:border-blue-400 text-xs font-semibold text-[#171717]" style={{ borderRadius: 'var(--cms-btn-radius, 8px)' }}>
              {lnk.label} →
            </Link>
          ))}
        </div>
      );
    case 'quote':
      return (
        <blockquote key={block.id || idx} style={wrapperStyle} className="p-6 border-l-4 bg-[#F7F8FA] rounded-r-xl space-y-2" >
          <p className="text-base italic text-[#171717]">&ldquo;{c.quote || c.text}&rdquo;</p>
          {c.author && <footer className="text-xs font-bold text-[#626A73]">— {c.author}</footer>}
        </blockquote>
      );
    case 'faq':
      return (
        <div key={block.id || idx} className="space-y-3">
          {(Array.isArray(c.items) ? c.items : []).map((q, qIdx) => (
            <div key={qIdx} className="p-4 border border-[#E8EAED] bg-white" style={{ borderRadius: 'var(--cms-card-radius, 10px)' }}>
              <h4 className="text-sm font-bold text-[#171717]">{q.question}</h4>
              <p className="text-xs text-[#626A73] mt-1">{q.answer}</p>
            </div>
          ))}
        </div>
      );
    case 'announcement_list': {
      const notices = (bundle?.notices || []).slice(0, Number(c.limit) || 4);
      return (
        <div key={block.id || idx} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {notices.map((n) => (
            <Link key={n.id} to="/announcements" className="p-4 border border-[#E8EAED] bg-white text-xs space-y-1" style={{ borderRadius: 'var(--cms-card-radius, 10px)' }}>
              <div className="font-bold text-[#171717]">{n.title}</div>
              <p className="text-[#626A73] line-clamp-1">{n.summary}</p>
            </Link>
          ))}
        </div>
      );
    }
    case 'event_list': {
      const evs = (bootstrap?.publicEvents || bundle?.events || []).slice(0, Number(c.limit) || 4);
      return (
        <div key={block.id || idx} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {evs.map((ev) => (
            <Link key={ev.id} to="/events" className="p-4 border border-[#E8EAED] bg-white text-xs space-y-1" style={{ borderRadius: 'var(--cms-card-radius, 10px)' }}>
              <div className="font-bold text-[#171717]">{ev.title}</div>
              <p className="text-[#626A73]">{ev.venue || 'Campus'}</p>
            </Link>
          ))}
        </div>
      );
    }
    case 'divider':
      return <hr key={block.id || idx} className="border-t border-[#E8EAED] my-4" />;
    case 'spacer': {
      const h = c.height === 'lg' ? 'h-14' : c.height === 'sm' ? 'h-4' : 'h-8';
      return <div key={block.id || idx} className={h} />;
    }
    default:
      return null;
  }
}

export const CustomSection = ({ section, bootstrap, bundle }) => {
  const cfg = section?.section_config || {};
  const styleCfg = section?.style_config || {};
  const align = styleCfg.textAlign === 'center' ? 'text-center mx-auto' : '';
  const blocks = Array.isArray(cfg.blocks) ? cfg.blocks : [];
  const items = Array.isArray(cfg.cards) && cfg.cards.length > 0 ? cfg.cards : Array.isArray(cfg.items) ? cfg.items : [];
  const hasImage = Boolean(cfg.imageUrl || cfg.imageMedia?.url);
  const imgLeft = cfg.imagePosition === 'left';

  return (
    <SectionShell section={section} id={section?.section_key} defaultBg="var(--cms-page-bg, #FFFFFF)">
      <div className="space-y-8">
        {(section?.heading || section?.subheading || cfg.body || hasImage) && (
          <div className={hasImage ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-center' : ''}>
            <div className={`${hasImage ? `lg:col-span-7 ${imgLeft ? 'lg:order-2' : ''}` : `max-w-3xl ${align}`} space-y-3`}>
              {cfg.eyebrow && (
                <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                  {cfg.eyebrow}
                </span>
              )}
              {section?.heading && (
                <h2 className="text-3xl font-bold tracking-tight" style={{ color: styleCfg.headingColor || 'var(--cms-heading-color, #171717)' }}>
                  {section.heading}
                </h2>
              )}
              {section?.subheading && <p className="text-sm leading-relaxed">{section.subheading}</p>}
              {cfg.body && <div className="text-sm leading-relaxed whitespace-pre-line">{cfg.body}</div>}
              {cfg.ctaLabel && (
                <div className="pt-2">
                  <Link
                    to={cfg.ctaUrl || '/admissions'}
                    className="inline-flex items-center px-5 py-2.5 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--cms-btn-bg, #2563EB)', color: 'var(--cms-btn-text, #FFFFFF)', borderRadius: 'var(--cms-btn-radius, 8px)' }}
                  >
                    {cfg.ctaLabel}
                  </Link>
                </div>
              )}
            </div>
            {hasImage && (
              <div className={`lg:col-span-5 ${imgLeft ? 'lg:order-1' : ''}`}>
                <div className="overflow-hidden border bg-[#F7F8FA]" style={{ borderRadius: 'var(--cms-card-radius, 16px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
                  <ResponsiveCmsImage
                    src={cfg.imageUrl}
                    media={cfg.imageMedia}
                    alt={section?.heading || section?.display_name || 'Section media'}
                    className="w-full h-72 sm:h-80 object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {blocks.length > 0 && (
          <div className="space-y-8">
            {blocks
              .slice()
              .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
              .map((blk, idx) => renderCustomBlock(blk, idx, { bootstrap, bundle }))}
          </div>
        )}

        {items.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((item, idx) => (
              <div key={idx} className="p-5 bg-white border border-[#E8EAED]" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
                {item.title && <h3 className="text-sm font-bold text-[#171717]">{item.title}</h3>}
                {item.description && <p className="text-xs text-[#626A73] mt-1">{item.description}</p>}
                {item.linkUrl && (
                  <Link to={item.linkUrl} className="inline-block mt-2 text-xs font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                    Learn More →
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </SectionShell>
  );
};
