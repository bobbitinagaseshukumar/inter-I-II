import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { Button } from '../../ui/Button/Button';
import apiClient from '../../../api/client';
import { resolveMediaUrl } from '../../media/mediaUtils';
import ResponsiveCmsImage from '../../media/ResponsiveCmsImage';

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
            <div className="pt-2 border-t border-[#E8EAED]">
              <a
                href={liveSettings.campusMapEmbedUrl || 'https://maps.google.com'}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                style={{ color: 'var(--cms-link-color, #2563EB)' }}
              >
                <span>Open in Google Maps</span>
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

export const CustomSection = ({ section }) => {
  const cfg = section?.section_config || {};
  const styleCfg = section?.style_config || {};
  const align = styleCfg.textAlign === 'center' ? 'text-center mx-auto' : '';
  const items = Array.isArray(cfg.cards) && cfg.cards.length > 0 ? cfg.cards : Array.isArray(cfg.items) ? cfg.items : [];
  const hasImage = Boolean(cfg.imageUrl || cfg.imageMedia?.url);
  const imgLeft = cfg.imagePosition === 'left';

  return (
    <section
      id={section?.section_key}
      className="py-16 border-b"
      style={{
        backgroundColor: styleCfg.backgroundColor || 'var(--cms-page-bg, #FFFFFF)',
        color: styleCfg.textColor || 'var(--cms-body-color, #626A73)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8 space-y-8" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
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
    </section>
  );
};
