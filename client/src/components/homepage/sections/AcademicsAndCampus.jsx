import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Calendar, Check, X } from 'lucide-react';
import ResponsiveCmsImage from '../../media/ResponsiveCmsImage';
import SectionShell from './SectionShell';

const FALLBACK_PROGRAMS = [
  {
    id: 'mpc',
    code: 'MPC',
    name: 'Mathematics, Physics & Chemistry',
    badge: 'IIT-JEE Track',
    badgeColor: 'bg-blue-50 text-[#2563EB] border-blue-200',
    description: 'Comprehensive foundation in calculus, physics, and chemistry with lab experiments.',
    subjects: ['Mathematics', 'Physics', 'Chemistry', 'IIT-JEE Coaching'],
    seats: '120 Seats',
    image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80',
  },
  {
    id: 'bipc',
    code: 'BiPC',
    name: 'Biology, Physics & Chemistry',
    badge: 'NEET-UG Track',
    badgeColor: 'bg-emerald-50 text-[#0F766E] border-emerald-200',
    description: 'Designed for aspiring medical and life-science scholars with bio-organic labs.',
    subjects: ['Botany', 'Zoology', 'Physics', 'NEET-UG Drills'],
    seats: '120 Seats',
    image: 'https://images.unsplash.com/photo-1579154204601-01588f351e67?w=800&auto=format&fit=crop&q=80',
  },
  {
    id: 'cec',
    code: 'MA / CEC',
    name: 'Commerce, Economics & Arts',
    badge: 'CA & UPSC Track',
    badgeColor: 'bg-amber-50 text-[#B45309] border-amber-200',
    description: 'Emphasizes accountancy, macroeconomics, and constitutional governance.',
    subjects: ['Financial Accounting', 'Economics', 'Civics & Law', 'CA Clinics'],
    seats: '60 Seats',
    image: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&auto=format&fit=crop&q=80',
  },
];

const FACILITY_IMAGE_POOL = [
  'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1562774053-701939374585?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1511578314322-379afb476865?w=800&auto=format&fit=crop&q=80',
];

export const AcademicProgramsSection = ({ section, bootstrap, bundle }) => {
  const cfg = section?.section_config || {};
  const layout = section?.layout_style || 'grid';
  const limit = Math.max(1, Number(section?.max_items) || 6);
  const customCards = Array.isArray(cfg.customPrograms) && cfg.customPrograms.length > 0 ? cfg.customPrograms : null;
  let dbBranches =
    Array.isArray(bootstrap?.branches) && bootstrap.branches.length > 0
      ? bootstrap.branches
      : bundle?.branches || [];

  if (Array.isArray(cfg.selectedBranchIds) && cfg.selectedBranchIds.length > 0 && dbBranches.length > 0) {
    const order = new Map(cfg.selectedBranchIds.map((id, i) => [String(id), i]));
    dbBranches = dbBranches
      .filter((b) => order.has(String(b.id)))
      .sort((a, b) => order.get(String(a.id)) - order.get(String(b.id)));
  }

  const programs = (customCards || (dbBranches.length > 0 ? dbBranches : FALLBACK_PROGRAMS)).slice(0, limit);

  return (
    <SectionShell section={section} id="programs" defaultBg="var(--cms-page-bg, #FFFFFF)">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || 'Our Academic Programs'}
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2" style={{ color: 'var(--cms-heading-color, #171717)', fontFamily: 'var(--cms-heading-font, inherit)' }}>
            {section?.heading || 'Find the Path That Fits Your Future.'}
          </h2>
          <p className="text-sm text-[#626A73] mt-2">
            {section?.subheading || '2-Year Board-accredited Intermediate streams with integrated practical laboratory work.'}
          </p>
        </div>

        <div className={layout === 'carousel' ? 'flex gap-6 overflow-x-auto pb-3 snap-x' : layout === 'two_column' ? 'grid grid-cols-1 md:grid-cols-2 gap-8' : 'grid grid-cols-1 md:grid-cols-3 gap-8'}>
          {programs.map((br, idx) => {
            const preset = FALLBACK_PROGRAMS.find(
              (p) =>
                p.code.toLowerCase().includes(String(br.code || '').toLowerCase()) ||
                String(br.code || '').toLowerCase() === p.id
            );
            const subjectNames =
              Array.isArray(br.subjects) && br.subjects.length > 0
                ? br.subjects.slice(0, 4).map((s) => (typeof s === 'string' ? s : s.name))
                : preset?.subjects || ['Core Stream Theory Modules', 'Practical Lab Sessions'];
            const slug = br.slug || br.public_slug || String(br.code || idx).toLowerCase();

            return (
              <div
                key={br.id || idx}
                className="group bg-white border overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                style={{ borderRadius: 'var(--cms-card-radius, 16px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}
              >
                <div>
                  <div className="relative h-48 overflow-hidden bg-neutral-100">
                    <ResponsiveCmsImage
                      src={br.imageUrl || br.image || preset?.image || 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=800&auto=format&fit=crop&q=80'}
                      media={br.imageMedia}
                      alt={br.display_name || br.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-3 left-3">
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${preset?.badgeColor || 'bg-blue-50 text-[#2563EB] border-blue-200'} bg-white/95`}>
                        {br.branch_category || br.category || preset?.badge || 'Recognized Stream'}
                      </span>
                    </div>
                  </div>
                  <div className="p-6 space-y-4">
                    <div>
                      <span className="text-xs font-mono font-bold block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                        {br.code || 'Program'}
                      </span>
                      <h3 className="text-lg font-bold text-[#171717] mt-1">{br.display_name || br.name || br.title}</h3>
                      <p className="text-xs text-[#626A73] mt-2 leading-relaxed line-clamp-3">
                        {br.public_summary || br.description || preset?.description}
                      </p>
                    </div>
                    <div className="space-y-1.5 pt-2 border-t border-[#E8EAED]">
                      <span className="text-[11px] font-semibold text-[#171717] uppercase tracking-wider block">
                        Core Subjects:
                      </span>
                      {subjectNames.map((sub, sIdx) => (
                        <div key={sIdx} className="flex items-center gap-2 text-xs text-[#626A73]">
                          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--cms-accent, #2563EB)' }} />
                          <span className="truncate">{sub}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="p-6 pt-3 border-t border-[#E8EAED] mt-4 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#626A73]">
                    {br.seat_capacity ? `${br.seat_capacity} Seats` : br.seats || 'Open Intake'}
                  </span>
                  <div className="flex items-center gap-3">
                    <Link to={br.linkUrl || `/academics/branches/${slug}`} className="text-xs font-semibold text-[#626A73] hover:text-[#171717]">
                      Details
                    </Link>
                    <Link to="/admissions/apply" className="inline-flex items-center gap-1 text-xs font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                      <span>{cfg.buttonText || 'Apply'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
    </SectionShell>
  );
};

export const FeaturedFacultySection = ({ section, bootstrap }) => {
  const cfg = section?.section_config || {};
  const layout = section?.layout_style || 'grid';
  const limit = Math.max(1, Number(section?.max_items) || 6);
  let faculty = bootstrap?.featuredFaculty || [];
  if (Array.isArray(cfg.selectedFacultyIds) && cfg.selectedFacultyIds.length > 0 && faculty.length > 0) {
    const order = new Map(cfg.selectedFacultyIds.map((id, i) => [String(id), i]));
    faculty = faculty
      .filter((f) => order.has(String(f.id)))
      .sort((a, b) => order.get(String(a.id)) - order.get(String(b.id)));
  }
  faculty = faculty.slice(0, limit);
  if (faculty.length === 0) return null;

  return (
    <SectionShell section={section} id="faculty" defaultBg="var(--cms-section-bg, #F7F8FA)">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
              {cfg.eyebrow || 'Academic Mentors'}
            </span>
            <h2 className="text-3xl font-bold tracking-tight mt-1.5" style={{ color: 'var(--cms-heading-color, #171717)' }}>
              {section?.heading || 'Distinguished Faculty Directory'}
            </h2>
            <p className="text-xs text-[#626A73] mt-1">
              {section?.subheading || 'Dedicated subject experts guiding intermediate cohorts.'}
            </p>
          </div>
          <Link to="/faculty" className="text-xs font-semibold hover:underline shrink-0" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
            Full Faculty Directory →
          </Link>
        </div>

        <div
          className={
            layout === 'carousel'
              ? 'flex gap-5 overflow-x-auto pb-3 snap-x'
              : faculty.length <= 2
              ? 'grid grid-cols-1 sm:grid-cols-2 gap-5'
              : faculty.length === 4
              ? 'grid grid-cols-1 sm:grid-cols-2 gap-5'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
          }
        >
          {faculty.map((f) => (
            <Link
              key={f.id}
              to={f.public_slug ? `/faculty/${f.public_slug}` : '/faculty'}
              className={`p-5 bg-white border border-[#E8EAED] hover:border-[#2563EB]/40 shadow-2xs transition-all flex items-start gap-4 ${layout === 'carousel' ? 'min-w-[290px] snap-start' : ''}`}
              style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}
            >
              <div className="w-12 h-12 rounded-xl bg-blue-50 font-bold flex items-center justify-center shrink-0 overflow-hidden" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                {f.photo_url ? (
                  <ResponsiveCmsImage src={f.photo_url} alt={`${f.first_name} ${f.last_name}`} className="w-full h-full object-cover" />
                ) : (
                  `${f.first_name?.[0] || ''}${f.last_name?.[0] || ''}`
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#171717] truncate">
                  {f.first_name} {f.last_name}
                </h3>
                <div className="text-xs font-medium truncate" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                  {f.designation || 'Senior Lecturer'} {f.department_name ? `• ${f.department_name}` : ''}
                </div>
                <p className="text-[11px] text-[#626A73] mt-1 line-clamp-2">
                  {f.qualifications || f.specialization || f.public_bio || 'Intermediate Faculty Specialist'}
                </p>
              </div>
            </Link>
          ))}
        </div>
    </SectionShell>
  );
};

export const FacilitiesSection = ({ section, liveSettings, bootstrap }) => {
  const [filter, setFilter] = useState('all');
  const [activeFacility, setActiveFacility] = useState(null);
  const cfg = section?.section_config || {};
  const limit = Math.max(1, Number(section?.max_items) || 8);
  const items =
    Array.isArray(cfg.items) && cfg.items.length > 0
      ? cfg.items.filter((i) => i.isVisible !== false)
      : liveSettings.facilitiesShowcase || [];
  if (items.length === 0) return null;

  const categories = ['all', ...Array.from(new Set(items.map((f) => String(f.category || 'Campus').toLowerCase())))];
  const filtered = (
    filter === 'all' ? items : items.filter((f) => String(f.category || 'Campus').toLowerCase() === filter)
  ).slice(0, limit);
  const libSum = bootstrap?.librarySummary;

  return (
    <SectionShell section={section} id="facilities" defaultBg="var(--cms-page-bg, #FFFFFF)">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
              {cfg.eyebrow || 'Campus Facilities'}
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2" style={{ color: 'var(--cms-heading-color, #171717)' }}>
              {section?.heading || 'Modern Spaces Designed for Discovery & Focus.'}
            </h2>
            <p className="text-sm text-[#626A73] mt-1.5 max-w-xl">
              {section?.subheading || 'Integrated campus equipped with modern laboratories, central library, and athletics.'}
            </p>
            {cfg.showLibraryCatalogBadge !== false && libSum?.total_titles > 0 && (
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                <BookOpen className="w-3.5 h-3.5" /> Central Library: {libSum.total_titles} Titles ({libSum.total_volumes} Volumes)
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {categories.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-md font-medium capitalize transition-all ${
                  filter === tab ? 'text-white' : 'bg-[#F7F8FA] text-[#626A73] border border-[#E8EAED]'
                }`}
                style={filter === tab ? { backgroundColor: 'var(--cms-btn-bg, #2563EB)' } : undefined}
              >
                {tab === 'all' ? 'All Spaces' : tab}
              </button>
            ))}
          </div>
        </div>

        <div
          className={
            filtered.length === 1
              ? 'grid grid-cols-1 max-w-md'
              : filtered.length === 2 || filtered.length === 4
              ? 'grid grid-cols-1 md:grid-cols-2 gap-6'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
          }
        >
          {filtered.map((facility, idx) => (
            <div
              key={idx}
              className="group bg-white border overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              style={{ borderRadius: 'var(--cms-card-radius, 12px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}
            >
              <div>
                <div className="relative h-48 overflow-hidden bg-neutral-100">
                  <ResponsiveCmsImage
                    src={facility.imageUrl || facility.image || FACILITY_IMAGE_POOL[idx % FACILITY_IMAGE_POOL.length]}
                    media={facility.imageMedia}
                    alt={facility.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-5 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                    {facility.category || 'Facility'}
                  </span>
                  <h3 className="text-sm font-bold text-[#171717]">{facility.title}</h3>
                  <p className="text-xs text-[#626A73] leading-relaxed">{facility.description}</p>
                  {Array.isArray(facility.features) && facility.features.length > 0 && (
                    <ul className="space-y-1 pt-1">
                      {facility.features.slice(0, 3).map((ft, fIdx) => (
                        <li key={fIdx} className="flex items-center gap-1.5 text-[11px] text-[#626A73]">
                          <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>{ft}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <div className="p-5 pt-3 border-t border-[#E8EAED] text-[11px] font-medium flex items-center justify-between" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                <span>{facility.metric || facility.specs || 'Campus Certified'}</span>
                <div className="flex items-center gap-2.5">
                  {(facility.detailedDescription || (Array.isArray(facility.galleryUrls) && facility.galleryUrls.length > 0)) && (
                    <button type="button" onClick={() => setActiveFacility(facility)} className="font-semibold hover:underline">
                      Gallery
                    </button>
                  )}
                  {facility.linkUrl && (
                    <Link to={facility.linkUrl} className="hover:underline font-semibold">Explore →</Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {activeFacility && (
          <div className="fixed inset-0 z-[2000] bg-black/75 flex items-center justify-center p-4" onClick={() => setActiveFacility(null)}>
            <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase text-blue-600">{activeFacility.category}</span>
                  <h3 className="text-lg font-bold text-slate-900">{activeFacility.title}</h3>
                </div>
                <button type="button" onClick={() => setActiveFacility(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{activeFacility.detailedDescription || activeFacility.description}</p>
              {Array.isArray(activeFacility.galleryUrls) && activeFacility.galleryUrls.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  {activeFacility.galleryUrls.map((u, uIdx) => (
                    <ResponsiveCmsImage key={uIdx} src={u} alt={`${activeFacility.title} ${uIdx + 1}`} className="w-full h-40 object-cover rounded-lg" />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
    </SectionShell>
  );
};

export const CampusLifeSection = ({ section, bundle, onOpenPublication }) => {
  const cfg = section?.section_config || {};
  const limit = Math.max(1, Number(section?.max_items) || 4);
  const cards =
    Array.isArray(cfg.cards) && cfg.cards.length > 0
      ? cfg.cards
      : [
          { title: 'Inter-Collegiate Athletics League', description: 'Track events, basketball, volleyball, and chess championships.' },
          { title: 'Science & Olympiad Club', description: 'Weekly problem-solving seminars and monthly science exhibitions.' },
          { title: 'Community Outreach & NSS', description: 'Volunteer drives, plantations, and rural literacy initiatives.' },
        ];
  const liveEvents = (bundle?.events || []).slice(0, limit);

  return (
    <section
      className="py-20 border-b"
      style={{
        backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-page-bg, #FFFFFF)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8 space-y-10" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || 'Student Life & Community'}
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2" style={{ color: 'var(--cms-heading-color, #171717)' }}>
            {section?.heading || 'A Vibrant Campus Beyond the Classroom.'}
          </h2>
          <p className="text-sm text-[#626A73] mt-2">
            {section?.subheading || 'Developing character, leadership, and sportsmanship through clubs and campus events.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
          <div className="md:col-span-7 overflow-hidden border bg-white shadow-xs flex flex-col justify-between" style={{ borderRadius: 'var(--cms-card-radius, 16px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
            <div className="relative h-64 sm:h-72 overflow-hidden bg-neutral-100">
              <ResponsiveCmsImage
                src={cfg.featuredImageUrl || 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1000&auto=format&fit=crop&q=80'}
                media={cfg.featuredImageMedia}
                alt={cfg.featuredTitle || 'Campus Student Life'}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider bg-blue-50 px-2.5 py-0.5 rounded-full inline-block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                Campus Life & Culture
              </span>
              <h4 className="text-lg font-bold text-[#171717]">
                {cfg.featuredTitle || 'Annual Cultural Fest & Science Expo'}
              </h4>
              <p className="text-xs text-[#626A73] leading-relaxed">
                {cfg.featuredDescription || 'Scholars participate in robotics demonstrations, science seminars, debates, and cultural performances.'}
              </p>
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col justify-between gap-4">
            {cards.map((card, idx) => (
              <div key={idx} className="p-5 rounded-xl bg-[#F7F8FA] border border-[#E8EAED]">
                <h4 className="text-xs font-bold text-[#171717]">{card.title}</h4>
                <p className="text-xs text-[#626A73] mt-1">{card.description}</p>
              </div>
            ))}
            <div className="p-4 rounded-xl border border-[#E8EAED] bg-white flex items-center justify-between text-xs">
              <span className="font-semibold text-[#171717]">Upcoming Events ({liveEvents.length})</span>
              <Link to="/events" className="font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                Events Calendar →
              </Link>
            </div>
          </div>
        </div>

        {liveEvents.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            {liveEvents.map((ev) => (
              <div
                key={ev.id}
                onClick={() => onOpenPublication?.(ev)}
                className="cursor-pointer p-4 rounded-xl border border-[#E8EAED] bg-[#F7F8FA] hover:border-blue-400/50 transition-all space-y-1.5"
              >
                <div className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                  <Calendar className="w-3.5 h-3.5" />
                  {ev.start_datetime ? new Date(ev.start_datetime).toLocaleDateString('en-IN') : 'Upcoming'}
                </div>
                <h4 className="text-xs font-bold text-[#171717]">{ev.event_title || ev.title}</h4>
                <p className="text-[11px] text-[#626A73] line-clamp-1">{ev.venue || ev.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
