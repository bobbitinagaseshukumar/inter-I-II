import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Compass, FlaskConical, Quote, ShieldCheck, Sparkles, Target, Users } from 'lucide-react';
import ResponsiveCmsImage from '../../media/ResponsiveCmsImage';
import SectionShell, { getBodySizeClass, getHeadingSizeClass } from './SectionShell';

const ICON_MAP = {
  ShieldCheck,
  Users,
  FlaskConical,
  Target,
  BookOpen,
  Compass,
  Sparkles,
};

function renderLeadershipLayout({
  section,
  defaultName,
  defaultDesignation,
  defaultHeading,
  defaultMessage,
  defaultPhoto,
  defaultEyebrow,
  sectionId,
  defaultBg,
}) {
  const cfg = section?.section_config || {};
  const styleCfg = section?.style_config || {};
  const layout = section?.layout_style || 'split_left';

  const personName = cfg.name || defaultName || 'Institutional Leader';
  const designation = cfg.designation || defaultDesignation || 'Office of Leadership';
  const messageText = cfg.message || section?.subheading || defaultMessage || '';
  const photoUrl = cfg.photoUrl || cfg.imageUrl || defaultPhoto;
  const signatureUrl = cfg.signatureUrl || '';
  const supportingPhotoUrl = cfg.supportingPhotoUrl || '';
  const readMoreLabel = cfg.readMoreLabel || 'Read More';
  const readMoreUrl = cfg.readMoreUrl || '/about/leadership';

  if (layout === 'centered') {
    return (
      <SectionShell section={section} id={sectionId} defaultBg={defaultBg}>
        <div className="max-w-3xl mx-auto text-center space-y-5">
          {photoUrl && (
            <div className="w-28 h-28 sm:w-32 sm:h-32 mx-auto rounded-full overflow-hidden border-2 border-[#E8EAED] shadow-sm bg-slate-100">
              <ResponsiveCmsImage src={photoUrl} media={cfg.photoMedia || cfg.imageMedia} alt={personName} className="w-full h-full object-cover" />
            </div>
          )}
          <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || defaultEyebrow}
          </span>
          <h2 className={`${getHeadingSizeClass(styleCfg)} font-bold tracking-tight`} style={{ color: 'var(--cms-heading-color, #171717)', fontFamily: 'var(--cms-heading-font, inherit)' }}>
            {section?.heading || defaultHeading}
          </h2>
          {messageText && (
            <p className={`${getBodySizeClass(styleCfg)} leading-relaxed whitespace-pre-line`} style={{ color: 'var(--cms-body-color, #626A73)' }}>
              {messageText}
            </p>
          )}
          {cfg.showSignature !== false && signatureUrl && (
            <div className="pt-1 flex justify-center">
              <ResponsiveCmsImage src={signatureUrl} alt={`${personName} signature`} className="h-12 object-contain" />
            </div>
          )}
          <div>
            <div className="text-sm font-bold" style={{ color: 'var(--cms-heading-color, #171717)' }}>{personName}</div>
            <div className="text-xs text-[#626A73]">{designation}</div>
          </div>
          {readMoreUrl && (
            <div className="pt-2">
              <Link to={readMoreUrl} className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
                {readMoreLabel} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </SectionShell>
    );
  }

  if (layout === 'quote_spotlight') {
    return (
      <SectionShell section={section} id={sectionId} defaultBg={defaultBg}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-2xl border bg-white p-6 sm:p-10 shadow-xs" style={{ borderRadius: 'var(--cms-card-radius, 16px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
          <div className="lg:col-span-5">
            <div className="overflow-hidden border bg-slate-100 h-72 sm:h-96" style={{ borderRadius: 'var(--cms-card-radius, 14px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
              <ResponsiveCmsImage
                src={photoUrl || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80'}
                media={cfg.photoMedia || cfg.imageMedia}
                imageSettings={{ focalPoint: { x: 50, y: 15 } }}
                alt={personName}
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
          <div className="lg:col-span-7 space-y-4">
            <Quote className="w-8 h-8 opacity-30" style={{ color: 'var(--cms-accent, #2563EB)' }} />
            <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
              {cfg.eyebrow || defaultEyebrow}
            </span>
            <h2 className={`${getHeadingSizeClass(styleCfg, 'text-2xl sm:text-3xl')} font-bold tracking-tight`} style={{ color: 'var(--cms-heading-color, #171717)' }}>
              {section?.heading || defaultHeading}
            </h2>
            {messageText && (
              <blockquote className={`${getBodySizeClass(styleCfg)} leading-relaxed italic whitespace-pre-line border-l-4 pl-4`} style={{ borderColor: 'var(--cms-accent, #2563EB)', color: 'var(--cms-body-color, #475569)' }}>
                &ldquo;{messageText}&rdquo;
              </blockquote>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div>
                {cfg.showSignature !== false && signatureUrl && (
                  <ResponsiveCmsImage src={signatureUrl} alt={`${personName} signature`} className="h-10 object-contain mb-1.5" />
                )}
                <div className="text-sm font-bold text-[#171717]">{personName}</div>
                <div className="text-xs text-[#626A73]">{designation}</div>
              </div>
              {readMoreUrl && (
                <Link
                  to={readMoreUrl}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--cms-btn-bg, #2563EB)', color: 'var(--cms-btn-text, #FFFFFF)', borderRadius: 'var(--cms-btn-radius, 8px)' }}
                >
                  {readMoreLabel} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </SectionShell>
    );
  }

  const imageRight = layout === 'split_right';
  return (
    <SectionShell section={section} id={sectionId} defaultBg={defaultBg}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className={`lg:col-span-5 ${imageRight ? 'lg:order-2' : ''}`}>
          <div className="overflow-hidden border bg-slate-100 h-80 sm:h-96 shadow-xs" style={{ borderRadius: 'var(--cms-card-radius, 16px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
            <ResponsiveCmsImage
              src={photoUrl || 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=800&auto=format&fit=crop&q=80'}
              media={cfg.photoMedia || cfg.imageMedia}
              imageSettings={{ focalPoint: { x: 50, y: 15 } }}
              alt={personName}
              className="w-full h-full object-cover object-top"
            />
          </div>
          {supportingPhotoUrl && (
            <div className="mt-3 overflow-hidden border h-32 bg-slate-100" style={{ borderRadius: 'var(--cms-card-radius, 12px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
              <ResponsiveCmsImage src={supportingPhotoUrl} media={cfg.supportingPhotoMedia} alt={`${personName} campus`} className="w-full h-full object-cover" />
            </div>
          )}
        </div>

        <div className={`lg:col-span-7 space-y-4 ${imageRight ? 'lg:order-1' : ''}`}>
          <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || defaultEyebrow}
          </span>
          <h2 className={`${getHeadingSizeClass(styleCfg)} font-bold tracking-tight`} style={{ color: 'var(--cms-heading-color, #171717)', fontFamily: 'var(--cms-heading-font, inherit)' }}>
            {section?.heading || defaultHeading}
          </h2>
          {messageText && (
            <p className={`${getBodySizeClass(styleCfg)} leading-relaxed whitespace-pre-line`} style={{ color: 'var(--cms-body-color, #626A73)' }}>
              {messageText}
            </p>
          )}
          <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--cms-border-color, #E8EAED)' }}>
            <div>
              {cfg.showSignature !== false && signatureUrl && (
                <ResponsiveCmsImage src={signatureUrl} alt={`${personName} signature`} className="h-11 object-contain mb-1.5" />
              )}
              <div className="text-sm font-bold" style={{ color: 'var(--cms-heading-color, #171717)' }}>{personName}</div>
              <div className="text-xs text-[#626A73]">{designation}</div>
            </div>
            {readMoreUrl && (
              <Link
                to={readMoreUrl}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                style={{ backgroundColor: 'var(--cms-btn-bg, #2563EB)', color: 'var(--cms-btn-text, #FFFFFF)', borderRadius: 'var(--cms-btn-radius, 8px)' }}
              >
                {readMoreLabel} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </SectionShell>
  );
}

export const PrincipalMessageSection = ({ section, liveSettings }) =>
  renderLeadershipLayout({
    section,
    defaultName: liveSettings.principalName || 'College Principal',
    defaultDesignation: 'Principal',
    defaultHeading: "From the Principal's Desk",
    defaultMessage: liveSettings.principalMessage,
    defaultPhoto: liveSettings.principalPhotoUrl,
    defaultEyebrow: 'Academic Leadership',
    sectionId: 'principal-message',
    defaultBg: 'var(--cms-page-bg, #FFFFFF)',
  });

export const ChairmanMessageSection = ({ section, liveSettings }) =>
  renderLeadershipLayout({
    section,
    defaultName: liveSettings.chairmanName || 'College Chairman',
    defaultDesignation: 'Chairman & Managing Trustee',
    defaultHeading: "Message from the Chairman",
    defaultMessage: liveSettings.chairmanMessage,
    defaultPhoto: liveSettings.chairmanPhotoUrl,
    defaultEyebrow: 'Institutional Governance',
    sectionId: 'chairman-message',
    defaultBg: 'var(--cms-section-bg, #F7F8FA)',
  });

export const VisionMissionSection = ({ section, liveSettings }) => {
  const cfg = section?.section_config || {};
  const styleCfg = section?.style_config || {};
  const layout = section?.layout_style || 'three_column';

  const visionText = cfg.visionDescription || liveSettings.visionText || 'To cultivate disciplined intellect, conceptual curiosity, and ethical citizenship.';
  const missionText = cfg.missionDescription || liveSettings.missionText || 'To provide personalized mentorship, rigorous board preparation, and accessible campus opportunities.';
  const values = (Array.isArray(cfg.values) ? cfg.values : []).filter((v) => v.isVisible !== false);

  return (
    <SectionShell section={section} id="vision-mission" defaultBg="var(--cms-page-bg, #FFFFFF)">
      <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
        <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--cms-accent, #2563EB)' }}>
          {cfg.eyebrow || 'Our Guiding Purpose'}
        </span>
        <h2 className={`${getHeadingSizeClass(styleCfg)} font-bold tracking-tight`} style={{ color: 'var(--cms-heading-color, #171717)', fontFamily: 'var(--cms-heading-font, inherit)' }}>
          {section?.heading || 'Vision, Mission & Core Values'}
        </h2>
        {section?.subheading && (
          <p className="text-sm text-[#626A73]">{section.subheading}</p>
        )}
      </div>

      {/* Vision & Mission Blocks */}
      <div className={`grid gap-6 mb-10 ${layout === 'horizontal' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
        <div className="p-6 sm:p-8 border bg-[#F7F8FA] space-y-3" style={{ borderRadius: 'var(--cms-card-radius, 16px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
          <div className="flex items-center gap-3">
            {cfg.visionImageUrl ? (
              <ResponsiveCmsImage src={cfg.visionImageUrl} media={cfg.visionImageMedia} alt="Vision" className="w-10 h-10 rounded-lg object-cover" />
            ) : (
              <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-blue-100" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                <Compass className="w-5 h-5" />
              </div>
            )}
            <h3 className="text-lg font-bold text-[#171717]">{cfg.visionHeading || 'Our Vision'}</h3>
          </div>
          <p className="text-sm leading-relaxed text-[#626A73]">{visionText}</p>
        </div>

        <div className="p-6 sm:p-8 border bg-[#F7F8FA] space-y-3" style={{ borderRadius: 'var(--cms-card-radius, 16px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}>
          <div className="flex items-center gap-3">
            {cfg.missionImageUrl ? (
              <ResponsiveCmsImage src={cfg.missionImageUrl} media={cfg.missionImageMedia} alt="Mission" className="w-10 h-10 rounded-lg object-cover" />
            ) : (
              <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-emerald-100 text-emerald-700">
                <Target className="w-5 h-5" />
              </div>
            )}
            <h3 className="text-lg font-bold text-[#171717]">{cfg.missionHeading || 'Our Mission'}</h3>
          </div>
          <p className="text-sm leading-relaxed text-[#626A73]">{missionText}</p>
        </div>
      </div>

      {/* Core Values */}
      {values.length > 0 && (
        <div
          className={`grid gap-5 ${
            layout === 'text_focused'
              ? 'grid-cols-1 md:grid-cols-2'
              : layout === 'icon_grid'
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          {values.map((val, idx) => {
            const Icon = ICON_MAP[val.icon] || ShieldCheck;
            return (
              <div
                key={idx}
                className="p-5 border bg-white shadow-2xs space-y-2.5"
                style={{ borderRadius: 'var(--cms-card-radius, 12px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}
              >
                {layout !== 'text_focused' && (
                  val.imageUrl ? (
                    <ResponsiveCmsImage src={val.imageUrl} media={val.imageMedia} alt={val.title} className="w-10 h-10 rounded-lg object-cover" />
                  ) : (
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-blue-50" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                      <Icon className="w-4 h-4" />
                    </div>
                  )
                )}
                <h4 className="text-sm font-bold text-[#171717]">{val.title}</h4>
                <p className="text-xs text-[#626A73] leading-relaxed">{val.description}</p>
              </div>
            );
          })}
        </div>
      )}
    </SectionShell>
  );
};
