import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import HomepageSectionRenderer from './HomepageSectionRenderer';
import HomepageNewsTicker from './HomepageNewsTicker';

const DEFAULT_SECTION_ORDER = [
  'announcement_bar',
  'hero',
  'stats',
  'notices',
  'about',
  'branches',
  'student_features',
  'faculty_highlights',
  'facilities',
  'campus_life',
  'news',
  'gallery',
  'achievements',
  'reviews',
  'admissions_cta',
  'contact_cta',
];

export const HomepageRenderer = ({ bootstrap, bundle, homepageUpdates = null, ctxSettings = {}, isPreview = false }) => {
  const [selectedPublication, setSelectedPublication] = useState(null);

  const bootSettings = bootstrap?.settings || {};
  const appCfg = bootSettings.appearanceConfig || {};

  const liveSettings = useMemo(() => ({
    collegeName: bootSettings.collegeName || ctxSettings?.college_name || 'Apex Intermediate & Degree College',
    shortName: bootSettings.shortName || ctxSettings?.short_name || 'Apex College',
    tagline: bootSettings.tagline || ctxSettings?.tagline || 'Excellence in Education',
    code: bootSettings.code || ctxSettings?.college_code || '24018',
    estdYear: bootSettings.estdYear || ctxSettings?.estd_year || '1998',
    heroTitle: bootSettings.heroTitle || ctxSettings?.hero_title || 'Building Knowledge. Shaping Futures.',
    heroSubtitle:
      bootSettings.heroSubtitle ||
      ctxSettings?.hero_subtitle ||
      'A modern learning environment where intermediate students grow, excel in board examinations, and prepare for premier university entrance.',
    heroCtaText: bootSettings.heroCtaText || 'Explore Admissions 2026–27',
    heroImageUrl:
      bootSettings.heroImageUrl ||
      ctxSettings?.hero_image_url ||
      'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1000&auto=format&fit=crop&q=80',
    aboutText: bootSettings.aboutText || '',
    visionText: bootSettings.visionText || ctxSettings?.vision_text || '',
    missionText: bootSettings.missionText || ctxSettings?.mission_text || '',
    chairmanName: bootSettings.chairmanName || '',
    chairmanMessage: bootSettings.chairmanMessage || '',
    principalName: bootSettings.principalName || '',
    principalMessage: bootSettings.principalMessage || ctxSettings?.principal_message || '',
    admissionsOpen: bootSettings.admissionsOpen !== false,
    showToppersOnHomepage: bootSettings.showToppersOnHomepage ?? ctxSettings?.show_toppers_on_homepage ?? true,
    phone: bootSettings.phone || ctxSettings?.phone || '+91 (040) 2345-6789',
    admissionPhone: bootSettings.admissionPhone || bootSettings.phone || ctxSettings?.phone || '+91 (040) 2345-6789',
    email: bootSettings.email || ctxSettings?.email || 'admissions@collegeportal.edu',
    admissionEmail: bootSettings.admissionEmail || bootSettings.email || ctxSettings?.email || 'admissions@collegeportal.edu',
    officeHours: bootSettings.officeHours || 'Monday – Saturday: 8:30 AM – 5:30 PM IST',
    address: bootSettings.address || ctxSettings?.address || 'Campus Main Road, Hyderabad, Telangana',
    campusMapEmbedUrl: bootSettings.campusMapEmbedUrl || 'https://maps.google.com',
    quickStats: Array.isArray(bootSettings.quickStats) ? bootSettings.quickStats : [],
    facilitiesShowcase: Array.isArray(bootSettings.facilitiesShowcase) ? bootSettings.facilitiesShowcase : [],
    admissionsBannerConfig: bootSettings.admissionsBannerConfig || {},
  }), [bootSettings, ctxSettings]);

  const liveBundle = bundle || {
    notices: [],
    news: [],
    timetables: [],
    exams: [],
    holidays: [],
    events: [],
    achievements: [],
    toppers: [],
    gallery: [],
    branches: [],
  };

  const visibleSections = useMemo(() => {
    if (Array.isArray(bootstrap?.sections) && bootstrap.sections.length > 0) {
      return bootstrap.sections.filter((s) => s.is_visible !== false);
    }
    return DEFAULT_SECTION_ORDER.map((key, idx) => ({
      section_key: key,
      section_type: key,
      display_order: idx + 1,
      is_visible: true,
      section_config: {},
      style_config: {},
    }));
  }, [bootstrap?.sections]);

  const firstVisibleDispatchKey = useMemo(() => {
    const found = visibleSections.find((s) => ['news', 'timetables', 'exams', 'holidays'].includes(s.section_key));
    return found ? found.section_key : null;
  }, [visibleSections]);

  const branches =
    Array.isArray(bootstrap?.branches) && bootstrap.branches.length > 0
      ? bootstrap.branches
      : liveBundle.branches || [];

  const themeVars = {
    '--cms-primary': appCfg.primaryColor || bootSettings.primaryColor || '#183B56',
    '--cms-secondary': appCfg.secondaryColor || bootSettings.secondaryColor || '#0F1E33',
    '--cms-accent': appCfg.accentColor || bootSettings.accentColor || '#2563EB',
    '--cms-page-bg': appCfg.pageBg || '#FFFFFF',
    '--cms-section-bg': appCfg.sectionBg || '#F7F8FA',
    '--cms-heading-color': appCfg.headingColor || '#171717',
    '--cms-body-color': appCfg.bodyTextColor || '#626A73',
    '--cms-link-color': appCfg.linkColor || appCfg.accentColor || '#2563EB',
    '--cms-btn-bg': appCfg.buttonBg || appCfg.accentColor || '#2563EB',
    '--cms-btn-text': appCfg.buttonText || '#FFFFFF',
    '--cms-btn-radius': appCfg.buttonRadius || '8px',
    '--cms-card-radius': appCfg.cardRadius || '16px',
    '--cms-border-color': appCfg.borderColor || '#E8EAED',
    '--cms-heading-font': appCfg.headingFont || bootSettings.fontFamily || 'Inter',
    '--cms-body-font': appCfg.bodyFont || bootSettings.fontFamily || 'Inter',
    '--cms-max-width': appCfg.contentMaxWidth || '1280px',
    backgroundColor: appCfg.pageBg || '#FFFFFF',
    color: appCfg.headingColor || '#171717',
    fontFamily: appCfg.bodyFont || bootSettings.fontFamily || 'Inter, system-ui, sans-serif',
  };

  const tickerPlacement = homepageUpdates?.settings?.placement || 'below_hero';
  const showTickerInsideRenderer =
    homepageUpdates?.settings?.is_enabled !== false &&
    tickerPlacement !== 'above_navigation' &&
    tickerPlacement !== 'below_navigation';

  return (
    <div style={themeVars} className="min-h-screen">
      {visibleSections.map((section) => {
        const key = section.section_key;
        const renderBefore =
          showTickerInsideRenderer &&
          ((tickerPlacement === 'between_stats_and_intro' && key === 'about') ||
            (tickerPlacement === 'before_achievements' && key === 'achievements') ||
            (tickerPlacement === 'before_admission_cta' && key === 'admissions_cta'));
        const renderAfter =
          showTickerInsideRenderer &&
          ((tickerPlacement === 'below_hero' && key === 'hero') ||
            (tickerPlacement === 'between_programs_and_facilities' && key === 'branches'));

        return (
          <React.Fragment key={key}>
            {renderBefore && <HomepageNewsTicker updatesData={homepageUpdates} isPreview={isPreview} />}
            <HomepageSectionRenderer
              section={section}
              firstVisibleDispatchKey={firstVisibleDispatchKey}
              visibleSections={visibleSections}
              bootstrap={bootstrap}
              bundle={liveBundle}
              liveSettings={liveSettings}
              branches={branches}
              onOpenPublication={setSelectedPublication}
              isPreview={isPreview}
            />
            {renderAfter && <HomepageNewsTicker updatesData={homepageUpdates} isPreview={isPreview} />}
          </React.Fragment>
        );
      })}
      {showTickerInsideRenderer && tickerPlacement === 'above_footer' && (
        <HomepageNewsTicker updatesData={homepageUpdates} isPreview={isPreview} />
      )}

      {selectedPublication && (
        <div className="fixed inset-0 z-[1600] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/95 z-10">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 uppercase">
                  {selectedPublication.content_type || 'Circular'}
                </span>
                <span className="text-[11px] text-slate-400">
                  {new Date(selectedPublication.publish_at || selectedPublication.created_at || new Date()).toLocaleDateString('en-IN')}
                </span>
              </div>
              <button onClick={() => setSelectedPublication(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <h2 className="text-xl font-bold text-slate-900">{selectedPublication.title}</h2>
              {selectedPublication.featured_image_url && (
                <div className="rounded-xl overflow-hidden border border-slate-200 max-h-72">
                  <img src={selectedPublication.featured_image_url} alt={selectedPublication.title} className="w-full h-full object-cover" />
                </div>
              )}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-700 font-medium">
                {selectedPublication.summary}
              </div>
              {selectedPublication.content_body && (
                <div className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{selectedPublication.content_body}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HomepageRenderer;
