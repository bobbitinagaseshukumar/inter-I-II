import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FlaskConical, HeartHandshake, Target, Users } from 'lucide-react';
import { Button } from '../../ui/Button/Button';
import ResponsiveCmsImage from '../../media/ResponsiveCmsImage';

export const StatisticsSection = ({ section, liveSettings }) => {
  const cfg = section?.section_config || {};
  const limit = Math.max(1, Number(section?.max_items) || 4);
  const items =
    Array.isArray(cfg.stats) && cfg.stats.length > 0
      ? cfg.stats.filter((s) => s.isVisible !== false)
      : liveSettings.quickStats || [];
  if (items.length === 0) return null;

  return (
    <section
      className="py-10 border-b"
      style={{
        backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-page-bg, #FFFFFF)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        {(section?.heading || section?.subheading) && (
          <div className="text-center mb-6">
            {section?.heading && (
              <h2 className="text-lg font-bold" style={{ color: 'var(--cms-heading-color, #171717)' }}>
                {section.heading}
              </h2>
            )}
            {section?.subheading && <p className="text-xs text-[#626A73] mt-0.5">{section.subheading}</p>}
          </div>
        )}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {items.slice(0, limit).map((st, idx) => (
            <div key={idx} className={idx < Math.min(items.length, limit) - 1 ? 'md:border-r border-[#E8EAED] md:pr-4' : ''}>
              <div
                className="text-3xl sm:text-4xl font-bold tracking-tight"
                style={{ color: idx % 2 === 1 ? 'var(--cms-accent, #2563EB)' : 'var(--cms-heading-color, #171717)' }}
              >
                {st.prefix || ''}{st.value}{st.suffix || ''}
              </div>
              <div className="text-xs text-[#626A73] font-medium mt-1">{st.label}</div>
              {st.description && <div className="text-[11px] text-slate-400 mt-0.5">{st.description}</div>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const CollegeIntroSection = ({ section, liveSettings }) => {
  const cfg = section?.section_config || {};
  const pillars =
    Array.isArray(cfg.pillars) && cfg.pillars.length > 0
      ? cfg.pillars
      : [
          { title: 'Academic Rigor', description: 'Structured syllabus mastery with weekly diagnostic tests.' },
          { title: '1:20 Mentorship', description: 'Personal advisor tracking weekly progress and wellbeing.' },
          { title: 'Proven Results', description: 'Consistent top state rankers and national exam qualifiers.' },
        ];
  const imgLeft = (cfg.imagePosition || 'left') !== 'right';

  return (
    <section
      id="about"
      className="scroll-mt-20 py-20 border-b"
      style={{
        backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-page-bg, #FFFFFF)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8 space-y-12" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className={`lg:col-span-5 ${imgLeft ? '' : 'lg:order-2'}`}>
            <div className="overflow-hidden border bg-[#F7F8FA]" style={{ borderRadius: 'var(--cms-card-radius, 16px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
              <ResponsiveCmsImage
                src={cfg.imageUrl || 'https://images.unsplash.com/photo-1562774053-701939374585?w=900&auto=format&fit=crop&q=80'}
                media={cfg.imageMedia}
                alt={`${liveSettings.collegeName} Architecture`}
                className="w-full h-[400px] sm:h-[440px] object-cover"
              />
            </div>
          </div>

          <div className={`lg:col-span-7 space-y-5 ${imgLeft ? '' : 'lg:order-1'}`}>
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
              {cfg.eyebrow || 'About Our Institution'}
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight" style={{ color: 'var(--cms-heading-color, #171717)', fontFamily: 'var(--cms-heading-font, inherit)' }}>
              {section?.heading || 'Education That Builds Confidence, Knowledge and Character.'}
            </h2>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--cms-body-color, #626A73)' }}>
              {section?.subheading || liveSettings.aboutText || `Founded in ${liveSettings.estdYear}, ${liveSettings.collegeName} provides transformative intermediate education through conceptual clarity and mentorship.`}
            </p>
            {cfg.extraParagraph && (
              <p className="text-sm leading-relaxed" style={{ color: 'var(--cms-body-color, #626A73)' }}>
                {cfg.extraParagraph}
              </p>
            )}
            {(liveSettings.visionText || liveSettings.missionText) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {liveSettings.visionText && (
                  <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E8EAED]">
                    <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--cms-accent, #2563EB)' }}>Our Vision</div>
                    <p className="text-xs text-[#626A73] mt-1 leading-relaxed">{liveSettings.visionText}</p>
                  </div>
                )}
                {liveSettings.missionText && (
                  <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E8EAED]">
                    <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--cms-accent, #2563EB)' }}>Our Mission</div>
                    <p className="text-xs text-[#626A73] mt-1 leading-relaxed">{liveSettings.missionText}</p>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              {pillars.map((pl, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E8EAED]">
                  <h4 className="text-xs font-bold text-[#171717] uppercase tracking-wide">{pl.title}</h4>
                  <p className="text-[11px] text-[#626A73] mt-1">{pl.description}</p>
                </div>
              ))}
            </div>

            {cfg.ctaLabel && (
              <div className="pt-1">
                <Link to={cfg.ctaUrl || '/about'} className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                  <span>{cfg.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>

        {(liveSettings.chairmanMessage || liveSettings.principalMessage) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            {liveSettings.chairmanMessage && (
              <div className="p-6 rounded-2xl bg-[#F7F8FA] border border-[#E8EAED] space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>Chairman&apos;s Message</span>
                <p className="text-xs text-[#626A73] leading-relaxed italic">&ldquo;{liveSettings.chairmanMessage}&rdquo;</p>
                <div className="text-xs font-bold text-[#171717]">{liveSettings.chairmanName || 'Chairman'}</div>
              </div>
            )}
            {liveSettings.principalMessage && (
              <div className="p-6 rounded-2xl bg-[#F7F8FA] border border-[#E8EAED] space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>Principal&apos;s Desk</span>
                <p className="text-xs text-[#626A73] leading-relaxed italic">&ldquo;{liveSettings.principalMessage}&rdquo;</p>
                <div className="text-xs font-bold text-[#171717]">{liveSettings.principalName || 'Principal'}</div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

const FEATURE_ICONS = [Users, FlaskConical, Target, HeartHandshake];

export const StudentFeaturesSection = ({ section }) => {
  const cfg = section?.section_config || {};
  const layout = section?.layout_style || 'split';
  const limit = Math.max(1, Number(section?.max_items) || 8);
  const rawCards =
    Array.isArray(cfg.cards) && cfg.cards.length > 0
      ? cfg.cards.filter((c) => c.isVisible !== false)
      : [
          { title: 'Experienced Faculty', description: 'Dedicated lecturers with board and competitive mentorship expertise.', linkUrl: '/faculty' },
          { title: 'Practical Laboratories', description: 'Hands-on Physics, Chemistry, and Biology research laboratories.', linkUrl: '#facilities' },
          { title: 'Integrated Exam Prep', description: 'In-house coaching for IIT-JEE, NEET-UG, and CA Foundation.', linkUrl: '#programs' },
          { title: 'Personal Mentorship', description: '1:20 teacher-to-student mentorship with regular parent updates.', linkUrl: '/login' },
        ];
  const cards = rawCards.slice(0, limit);

  return (
    <section
      id="why-choose"
      className="scroll-mt-20 py-20 border-b"
      style={{
        backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-section-bg, #F7F8FA)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div className={layout === 'split' ? 'grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start' : 'space-y-10'}>
          <div className={layout === 'split' ? 'lg:col-span-5 space-y-5' : 'text-center max-w-2xl mx-auto space-y-3'}>
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
              {cfg.eyebrow || 'Why Choose Us'}
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight" style={{ color: 'var(--cms-heading-color, #171717)' }}>
              {section?.heading || 'Designed for Students Who Value Genuine Understanding.'}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--cms-body-color, #626A73)' }}>
              {section?.subheading || 'Disciplined academic environment, laboratory infrastructure, and personalized mentorship.'}
            </p>
            {cfg.ctaLabel !== '' && (
              <Link to={cfg.ctaUrl || '/admissions/apply'} className="inline-block pt-1">
                <Button size="md" style={{ backgroundColor: 'var(--cms-btn-bg, #2563EB)', color: 'var(--cms-btn-text, #FFFFFF)', borderRadius: 'var(--cms-btn-radius, 8px)' }} className="text-xs font-medium px-5 py-2.5">
                  {cfg.ctaLabel || 'Schedule an Admissions Interview'}
                </Button>
              </Link>
            )}
          </div>

          <div className={layout === 'split' ? 'lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5'}>
            {cards.map((card, idx) => {
              const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length];
              return (
                <div key={idx} className="p-6 bg-white border border-[#E8EAED] shadow-xs flex flex-col justify-between" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
                  <div>
                    {card.imageUrl ? (
                      <ResponsiveCmsImage src={card.imageUrl} media={card.imageMedia} alt={card.title} className="w-full h-32 object-cover rounded-lg mb-3" />
                    ) : (
                      <div className="w-9 h-9 rounded-lg flex items-center justify-center mb-3" style={{ backgroundColor: 'rgba(37,99,235,0.1)', color: 'var(--cms-accent, #2563EB)' }}>
                        <Icon className="w-4 h-4" />
                      </div>
                    )}
                    <h3 className="text-sm font-bold text-[#171717]">{card.title}</h3>
                    <p className="text-xs text-[#626A73] mt-1.5 leading-relaxed">{card.description}</p>
                  </div>
                  {card.linkUrl && (
                    <Link to={card.linkUrl} className="inline-flex items-center gap-1 mt-3 text-xs font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                      Learn more <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
