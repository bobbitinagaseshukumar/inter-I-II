import React, { useMemo, useState } from 'react';
import { sanitizeRichHtml } from '../../../utils/htmlSanitizer';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  GraduationCap,
  HelpCircle,
  Mail,
  MapPin,
  PhoneCall,
  Users,
} from 'lucide-react';
import apiClient from '../../../api/client';
import ResponsiveCmsImage from '../../media/ResponsiveCmsImage';
import SectionShell, { getHeadingSizeClass } from './SectionShell';

const QUICK_LINK_ICONS = {
  GraduationCap,
  Users,
  Bell,
  Calendar,
  Download,
  FileText,
  PhoneCall,
  HelpCircle,
};

export const UpcomingEventsSection = ({ section, bootstrap, bundle, onOpenPublication }) => {
  const cfg = section?.section_config || {};
  const layout = section?.layout_style || 'grid';
  const limit = Math.max(1, Number(section?.max_items) || 6);
  const [catFilter, setCatFilter] = useState('all');

  const rawEvents = useMemo(() => {
    const merged = [...(bootstrap?.publicEvents || [])];
    const seen = new Set(merged.map((e) => e.title));
    for (const ev of bundle?.events || []) {
      if (!seen.has(ev.title)) merged.push(ev);
    }
    if (Array.isArray(cfg.selectedEventIds) && cfg.selectedEventIds.length > 0) {
      const orderMap = new Map(cfg.selectedEventIds.map((id, i) => [String(id), i]));
      return merged
        .filter((e) => orderMap.has(String(e.id)))
        .sort((a, b) => orderMap.get(String(a.id)) - orderMap.get(String(b.id)));
    }
    return merged;
  }, [bootstrap?.publicEvents, bundle?.events, cfg.selectedEventIds]);

  const categories = useMemo(
    () => ['all', ...Array.from(new Set(rawEvents.map((e) => e.category || 'Campus Event')))],
    [rawEvents]
  );

  const visibleEvents = (catFilter === 'all' ? rawEvents : rawEvents.filter((e) => (e.category || 'Campus Event') === catFilter)).slice(0, limit);
  if (visibleEvents.length === 0) return null;

  return (
    <SectionShell section={section} id="events" defaultBg="var(--cms-page-bg, #FFFFFF)">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || 'Campus Events & Seminars'}
          </span>
          <h2 className={`${getHeadingSizeClass(section?.style_config)} font-bold tracking-tight mt-1`} style={{ color: 'var(--cms-heading-color, #171717)' }}>
            {section?.heading || 'Upcoming Events & Activities'}
          </h2>
          {section?.subheading && <p className="text-sm text-[#626A73] mt-1">{section.subheading}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {categories.slice(0, 5).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${catFilter === cat ? 'text-white' : 'bg-[#F7F8FA] text-[#626A73] border border-[#E8EAED]'}`}
              style={catFilter === cat ? { backgroundColor: 'var(--cms-btn-bg, #2563EB)' } : undefined}
            >
              {cat}
            </button>
          ))}
          <Link to="/events" className="text-xs font-semibold hover:underline ml-2" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
            All Events →
          </Link>
        </div>
      </div>

      <div
        className={
          layout === 'list'
            ? 'space-y-4'
            : layout === 'carousel'
            ? 'flex gap-5 overflow-x-auto pb-3 snap-x'
            : visibleEvents.length === 1
            ? 'grid grid-cols-1 max-w-xl'
            : visibleEvents.length === 2 || visibleEvents.length === 4
            ? 'grid grid-cols-1 md:grid-cols-2 gap-6'
            : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
        }
      >
        {visibleEvents.map((ev) => (
          <div
            key={ev.id}
            onClick={() => (ev.slug ? onOpenPublication?.(ev) : null)}
            className={`bg-white border border-[#E8EAED] overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between ${
              layout === 'carousel' ? 'min-w-[300px] sm:min-w-[340px] snap-start' : ''
            } ${ev.slug ? 'cursor-pointer' : ''}`}
            style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}
          >
            <div>
              {ev.image_url && (
                <div className="h-44 overflow-hidden bg-slate-100">
                  <ResponsiveCmsImage src={ev.image_url} alt={ev.title} className="w-full h-full object-cover" />
                </div>
              )}
              <div className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                    {ev.category || 'Campus Event'}
                  </span>
                  <span className="text-[#626A73] font-medium">
                    {ev.start_date ? new Date(ev.start_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Scheduled'}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#171717]">{ev.title}</h3>
                {ev.description && <p className="text-xs text-[#626A73] line-clamp-2">{ev.description}</p>}
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#E8EAED] bg-[#FAFAFA] flex items-center justify-between text-[11px] text-[#626A73]">
              <span className="inline-flex items-center gap-1 truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0" /> {ev.venue || 'College Campus'}
              </span>
              <Link to={ev.slug ? `/events/${ev.slug}` : '/events'} className="font-semibold shrink-0 hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                Details →
              </Link>
            </div>
          </div>
        ))}
      </div>
    </SectionShell>
  );
};

export const AcademicCalendarSection = ({ section, bootstrap }) => {
  const cfg = section?.section_config || {};
  const limit = Math.max(1, Number(section?.max_items) || 8);
  const [cat, setCat] = useState('all');

  const curated = Array.isArray(cfg.dates) ? cfg.dates.filter((d) => d.isVisible !== false) : [];
  const dbCal = (bootstrap?.academicCalendar || []).map((c) => ({
    id: c.id,
    title: c.event_title,
    description: c.event_description,
    category: c.is_holiday ? 'Holiday' : c.event_type || 'Academic',
    dateLabel: c.start_date ? new Date(c.start_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '',
    endDateLabel: c.end_date && c.end_date !== c.start_date ? new Date(c.end_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '',
  }));

  const items = [...curated, ...dbCal];
  if (items.length === 0 && !cfg.showEmptyPlaceholder) return null;

  const categories = ['all', ...Array.from(new Set(items.map((i) => i.category || 'Academic')))];
  const filtered = (cat === 'all' ? items : items.filter((i) => (i.category || 'Academic') === cat)).slice(0, limit);

  return (
    <SectionShell section={section} id="calendar" defaultBg="var(--cms-section-bg, #F7F8FA)">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || 'Academic Schedule'}
          </span>
          <h2 className={`${getHeadingSizeClass(section?.style_config)} font-bold tracking-tight mt-1`} style={{ color: 'var(--cms-heading-color, #171717)' }}>
            {section?.heading || 'Academic Calendar & Important Dates'}
          </h2>
          {section?.subheading && <p className="text-sm text-[#626A73] mt-1">{section.subheading}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize ${cat === c ? 'text-white' : 'bg-white text-[#626A73] border border-[#E8EAED]'}`}
              style={cat === c ? { backgroundColor: 'var(--cms-btn-bg, #2563EB)' } : undefined}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-xs text-[#626A73] py-6 text-center bg-white rounded-xl border border-[#E8EAED]">
          No upcoming public calendar dates published at this moment.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item, idx) => (
            <div key={item.id || idx} className="p-4 bg-white border border-[#E8EAED] flex items-start gap-4" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
              <div className="px-3 py-2 rounded-lg bg-blue-50 text-center shrink-0 min-w-[84px]" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                <Calendar className="w-4 h-4 mx-auto mb-1" />
                <div className="text-[11px] font-bold">{item.dateLabel || 'TBD'}</div>
                {item.endDateLabel && <div className="text-[10px] opacity-80">to {item.endDateLabel}</div>}
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{item.category || 'Academic'}</span>
                <h4 className="text-sm font-bold text-[#171717] mt-0.5">{item.title}</h4>
                {item.description && <p className="text-xs text-[#626A73] mt-1">{item.description}</p>}
                {item.destination && (
                  <Link to={item.destination} className="inline-block mt-1.5 text-xs font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                    View Details →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionShell>
  );
};

export const QuickResourcesSection = ({ section, bootstrap }) => {
  const cfg = section?.section_config || {};
  const limit = Math.max(1, Number(section?.max_items) || 6);
  const docs = (bootstrap?.publicDocuments || []).slice(0, limit);
  if (docs.length === 0) return null;

  const handleDownload = async (doc) => {
    try {
      await apiClient.post(`/public/documents/${encodeURIComponent(doc.slug)}/download`).catch(() => {});
    } catch {
      // Non-blocking analytics increment
    }
    if (doc.file_url) window.open(doc.file_url, '_blank', 'noopener,noreferrer');
  };

  return (
    <SectionShell section={section} id="quick-resources" defaultBg="var(--cms-page-bg, #FFFFFF)">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || 'Public Resources'}
          </span>
          <h2 className={`${getHeadingSizeClass(section?.style_config)} font-bold tracking-tight mt-1`} style={{ color: 'var(--cms-heading-color, #171717)' }}>
            {section?.heading || 'Important Downloads & Student Resources'}
          </h2>
          {section?.subheading && <p className="text-sm text-[#626A73] mt-1">{section.subheading}</p>}
        </div>
        <Link to={cfg.ctaUrl || '/downloads'} className="text-xs font-semibold hover:underline shrink-0" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
          {cfg.ctaLabel || 'All Public Downloads'} →
        </Link>
      </div>

      <div
        className={
          docs.length === 1
            ? 'grid grid-cols-1 max-w-md gap-4'
            : docs.length === 2 || docs.length === 4
            ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
            : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
        }
      >
        {docs.map((doc) => (
          <div key={doc.id} className="p-5 border border-[#E8EAED] bg-[#F7F8FA] flex flex-col justify-between gap-4" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                <span className="px-2 py-0.5 rounded bg-blue-50 capitalize" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                  {String(doc.category || 'Document').replace(/_/g, ' ').toLowerCase()}
                </span>
                <span className="text-[#626A73]">{doc.file_size_label || 'PDF'}</span>
              </div>
              <h3 className="text-sm font-bold text-[#171717]">{doc.title}</h3>
              {doc.description && <p className="text-xs text-[#626A73] line-clamp-2">{doc.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => handleDownload(doc)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-[#E8EAED] hover:border-blue-400 text-[#171717]"
              style={{ borderRadius: 'var(--cms-btn-radius, 8px)' }}
            >
              <Download className="w-3.5 h-3.5" style={{ color: 'var(--cms-accent, #2563EB)' }} />
              Download Resource
            </button>
          </div>
        ))}
      </div>
    </SectionShell>
  );
};

export const PortalQuickLinksSection = ({ section }) => {
  const cfg = section?.section_config || {};
  const layout = section?.layout_style || 'grid';
  const links = (Array.isArray(cfg.links) ? cfg.links : []).filter((l) => l.isVisible !== false);
  if (links.length === 0) return null;

  return (
    <SectionShell section={section} id="portal-center" defaultBg="var(--cms-section-bg, #F7F8FA)">
      <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
        <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
          {cfg.eyebrow || 'Quick Access Portal'}
        </span>
        <h2 className={`${getHeadingSizeClass(section?.style_config)} font-bold tracking-tight`} style={{ color: 'var(--cms-heading-color, #171717)' }}>
          {section?.heading || 'Parent & Student Information Center'}
        </h2>
        {section?.subheading && <p className="text-sm text-[#626A73]">{section.subheading}</p>}
      </div>

      <div
        className={
          layout === 'list'
            ? 'max-w-3xl mx-auto space-y-3'
            : links.length <= 2
            ? 'grid grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto gap-4'
            : links.length === 3 || links.length === 6 || links.length === 5
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
            : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
        }
      >
        {links.map((item, idx) => {
          const Icon = QUICK_LINK_ICONS[item.icon] || GraduationCap;
          const isAnchor = String(item.url || '').startsWith('#');
          const Wrapper = isAnchor ? 'a' : Link;
          const props = isAnchor ? { href: item.url } : { to: item.url || '/login' };

          return (
            <Wrapper
              key={idx}
              {...props}
              className="p-4 bg-white border border-[#E8EAED] hover:border-blue-400 shadow-2xs transition-all flex items-start gap-3"
              style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}
            >
              <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-blue-50" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#171717]">{item.label}</div>
                {item.description && <p className="text-[11px] text-[#626A73] mt-0.5 line-clamp-2">{item.description}</p>}
              </div>
            </Wrapper>
          );
        })}
      </div>
    </SectionShell>
  );
};

export const FAQSection = ({ section, bootstrap }) => {
  const cfg = section?.section_config || {};
  const layout = section?.layout_style || 'accordion';
  const limit = Math.max(1, Number(section?.max_items) || 8);
  const allFaqs = bootstrap?.faqs || [];
  const [cat, setCat] = useState('all');
  const [openId, setOpenId] = useState(allFaqs[0]?.id || null);

  if (allFaqs.length === 0) return null;
  const categories = ['all', ...Array.from(new Set(allFaqs.map((f) => f.category || 'General')))];
  const visibleFaqs = (cat === 'all' ? allFaqs : allFaqs.filter((f) => (f.category || 'General') === cat)).slice(0, limit);

  return (
    <SectionShell section={section} id="faq" defaultBg="var(--cms-page-bg, #FFFFFF)">
      <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
        <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
          {cfg.eyebrow || 'Help & Guidance'}
        </span>
        <h2 className={`${getHeadingSizeClass(section?.style_config)} font-bold tracking-tight`} style={{ color: 'var(--cms-heading-color, #171717)' }}>
          {section?.heading || 'Frequently Asked Questions'}
        </h2>
        {section?.subheading && <p className="text-sm text-[#626A73]">{section.subheading}</p>}
      </div>

      {cfg.showCategories !== false && categories.length > 2 && (
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize ${cat === c ? 'text-white' : 'bg-[#F7F8FA] text-[#626A73] border border-[#E8EAED]'}`}
              style={cat === c ? { backgroundColor: 'var(--cms-btn-bg, #2563EB)' } : undefined}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {layout === 'list' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleFaqs.map((f) => (
            <div key={f.id} className="p-5 border border-[#E8EAED] bg-[#F7F8FA] space-y-2" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>{f.category}</span>
              <h4 className="text-sm font-bold text-[#171717]">{f.question}</h4>
              <div className="text-xs text-[#626A73] leading-relaxed" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(f.answer_html) }} />
              {f.link_url && (
                <Link to={f.link_url} className="inline-block text-xs font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                  {f.link_label || 'Learn more'} →
                </Link>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="max-w-3xl mx-auto divide-y divide-[#E8EAED] border border-[#E8EAED] bg-white overflow-hidden" style={{ borderRadius: 'var(--cms-card-radius, 14px)' }}>
          {visibleFaqs.map((f) => {
            const isOpen = openId === f.id;
            return (
              <div key={f.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : f.id)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F7F8FA]"
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>{f.category}</span>
                    <span className="text-sm font-bold text-[#171717]">{f.question}</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-[#626A73] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 pt-1 text-xs text-[#626A73] leading-relaxed space-y-2">
                    <div dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(f.answer_html) }} />
                    {f.link_url && (
                      <Link to={f.link_url} className="inline-block font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                        {f.link_label || 'Explore more'} →
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </SectionShell>
  );
};

export const AdmissionInformationSection = ({ section, bootstrap, liveSettings }) => {
  const cfg = section?.section_config || {};
  const campaigns = bootstrap?.admissionCampaigns || [];
  const selectedId = cfg.selectedCampaignId;
  const activeCampaign = (selectedId && campaigns.find((c) => String(c.id) === String(selectedId))) || campaigns[0] || null;
  if (!activeCampaign && !liveSettings.admissionsOpen) return null;

  return (
    <SectionShell section={section} id="admission-info" defaultBg="var(--cms-section-bg, #F7F8FA)">
      <div className="p-6 sm:p-10 bg-white border border-[#E8EAED] shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-8 items-center" style={{ borderRadius: 'var(--cms-card-radius, 16px)' }}>
        <div className="lg:col-span-8 space-y-3">
          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
              {cfg.eyebrow || 'Admissions Schedule & Eligibility'}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800">
              {activeCampaign?.status || (liveSettings.admissionsOpen ? 'Open' : 'Schedule')}
            </span>
          </div>
          <h2 className={`${getHeadingSizeClass(section?.style_config)} font-bold tracking-tight`} style={{ color: 'var(--cms-heading-color, #171717)' }}>
            {section?.heading || activeCampaign?.title || 'Admissions Open 2026–2027'}
          </h2>
          <p className="text-sm text-[#626A73] leading-relaxed">
            {section?.subheading || activeCampaign?.description || 'Review eligibility criteria, available Intermediate streams, and submit your application online.'}
          </p>
          {activeCampaign?.instructions && (
            <p className="text-xs text-[#626A73] whitespace-pre-line">{activeCampaign.instructions}</p>
          )}
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to={cfg.ctaUrl || '/admissions/apply'}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold"
              style={{ backgroundColor: 'var(--cms-btn-bg, #2563EB)', color: 'var(--cms-btn-text, #FFFFFF)', borderRadius: 'var(--cms-btn-radius, 8px)' }}
            >
              {cfg.ctaLabel || 'Apply Online Now'} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link to="/admissions" className="px-5 py-2.5 text-xs font-semibold border border-[#E8EAED] bg-[#F7F8FA] text-[#171717]" style={{ borderRadius: 'var(--cms-btn-radius, 8px)' }}>
              Eligibility & Prospectus
            </Link>
          </div>
        </div>
        <div className="lg:col-span-4 p-5 bg-[#F7F8FA] rounded-xl border border-[#E8EAED] space-y-2.5 text-xs">
          <div className="font-bold text-[#171717]">Key Campaign Details</div>
          {activeCampaign?.end_date && (
            <div className="flex justify-between">
              <span className="text-[#626A73]">Application Deadline</span>
              <span className="font-bold text-[#171717]">{new Date(activeCampaign.extended_deadline || activeCampaign.end_date).toLocaleDateString('en-IN')}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-[#626A73]">Admissions Desk</span>
            <span className="font-bold text-[#171717]">{activeCampaign?.contact_phone || liveSettings.admissionPhone}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#626A73]">Helpdesk Email</span>
            <span className="font-semibold text-blue-700 truncate">{activeCampaign?.contact_email || liveSettings.admissionEmail}</span>
          </div>
        </div>
      </div>
    </SectionShell>
  );
};

export const NewsletterSection = ({ section, isPreview = false }) => {
  const cfg = section?.section_config || {};
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (isPreview) return;
    setSubmitting(true);
    setError('');
    setResult(null);
    try {
      const res = await apiClient.post('/public/newsletter/subscribe', {
        email,
        consent,
        source_section: section?.section_key || 'newsletter',
      });
      setResult(res?.data?.message || 'Subscribed to college updates!');
      setEmail('');
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to subscribe right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SectionShell section={section} id="newsletter" defaultBg="var(--cms-page-bg, #FFFFFF)">
      <div className="max-w-2xl mx-auto text-center space-y-4">
        <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
          {cfg.eyebrow || 'Stay Informed'}
        </span>
        <h2 className={`${getHeadingSizeClass(section?.style_config, 'text-2xl sm:text-3xl')} font-bold tracking-tight`} style={{ color: 'var(--cms-heading-color, #171717)' }}>
          {section?.heading || 'Subscribe to Public College Circulars'}
        </h2>
        <p className="text-sm text-[#626A73]">
          {section?.subheading || 'Receive verified admission alerts and academic calendar updates.'}
        </p>

        <form onSubmit={handleSubscribe} className="space-y-3 pt-2">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Mail className="w-4 h-4 text-[#626A73] absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter parent or student email address"
                className="w-full pl-10 pr-4 py-2.5 text-sm border border-[#E8EAED] bg-[#F7F8FA] focus:bg-white outline-none"
                style={{ borderRadius: 'var(--cms-btn-radius, 8px)' }}
              />
            </div>
            <button
              type="submit"
              disabled={submitting || isPreview}
              className="px-6 py-2.5 text-xs font-semibold disabled:opacity-60"
              style={{ backgroundColor: 'var(--cms-btn-bg, #2563EB)', color: 'var(--cms-btn-text, #FFFFFF)', borderRadius: 'var(--cms-btn-radius, 8px)' }}
            >
              {submitting ? 'Subscribing...' : cfg.buttonLabel || 'Subscribe'}
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#626A73] cursor-pointer">
            <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I consent to receive official public college notices via email and may unsubscribe at any time.</span>
          </label>

          {cfg.privacyNotice && <p className="text-[11px] text-[#626A73]">{cfg.privacyNotice}</p>}
          {result && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4" /> {result}
            </div>
          )}
          {error && (
            <div className="px-4 py-2 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold">{error}</div>
          )}
        </form>
      </div>
    </SectionShell>
  );
};
