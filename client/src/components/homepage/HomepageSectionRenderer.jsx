import React, { useEffect, useRef } from 'react';
import { AnnouncementBarSection, HeroSection } from './sections/HeroAndAnnouncement';
import { StatisticsSection, CollegeIntroSection, StudentFeaturesSection } from './sections/OverviewAndStats';
import { AcademicProgramsSection, FeaturedFacultySection, FacilitiesSection, CampusLifeSection } from './sections/AcademicsAndCampus';
import { NoticesSection, NewsSection, GallerySection, AchievementsSection, ReviewsSection } from './sections/DispatchesAndCommunity';
import { AdmissionCTASection, ContactSection, CustomSection } from './sections/EngagementAndCustom';
import { PrincipalMessageSection, ChairmanMessageSection, VisionMissionSection } from './sections/LeadershipAndValues';
import {
  UpcomingEventsSection,
  AcademicCalendarSection,
  QuickResourcesSection,
  PortalQuickLinksSection,
  FAQSection,
  AdmissionInformationSection,
  NewsletterSection,
} from './sections/ExpandedEngagement';
import { trackAnalyticsEvent } from '../../services/analytics/publicTracker';

export const SECTION_REGISTRY = {
  announcement_bar: AnnouncementBarSection,
  hero: HeroSection,
  stats: StatisticsSection,
  notices: NoticesSection,
  principal_message: PrincipalMessageSection,
  chairman_message: ChairmanMessageSection,
  vision_mission: VisionMissionSection,
  about: CollegeIntroSection,
  branches: AcademicProgramsSection,
  student_features: StudentFeaturesSection,
  why_choose: StudentFeaturesSection,
  faculty_highlights: FeaturedFacultySection,
  facilities: FacilitiesSection,
  campus_life: CampusLifeSection,
  events: UpcomingEventsSection,
  calendar: AcademicCalendarSection,
  quick_resources: QuickResourcesSection,
  portal_quick_links: PortalQuickLinksSection,
  faq: FAQSection,
  news: NewsSection,
  timetables: NewsSection,
  exams: NewsSection,
  holidays: NewsSection,
  gallery: GallerySection,
  achievements: AchievementsSection,
  reviews: ReviewsSection,
  admission_info: AdmissionInformationSection,
  admissions_cta: AdmissionCTASection,
  newsletter: NewsletterSection,
  contact_cta: ContactSection,
  custom: CustomSection,
};

const DISPATCH_KEYS = ['news', 'timetables', 'exams', 'holidays'];

export const HomepageSectionRenderer = ({
  section,
  firstVisibleDispatchKey,
  visibleSections,
  bootstrap,
  bundle,
  liveSettings,
  branches,
  onOpenPublication,
  isPreview = false,
}) => {
  const key = section.section_key;
  const type = section.section_type || key;
  const wrapRef = useRef(null);

  useEffect(() => {
    if (isPreview || !wrapRef.current || !section?.section_key) return undefined;
    const node = wrapRef.current;
    let fired = false;
    const obs = new IntersectionObserver(
      (entries) => {
        if (!fired && entries.some((e) => e.isIntersecting)) {
          fired = true;
          trackAnalyticsEvent({
            event_type: 'section_impression',
            homepage_section_id: section.id || null,
            section_key: section.section_key,
            route_path: '/',
            dedupeKey: `sec_imp:${section.section_key}`,
          });
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [isPreview, section?.id, section?.section_key]);

  if (DISPATCH_KEYS.includes(key) && key !== firstVisibleDispatchKey) {
    return null;
  }

  const Component = SECTION_REGISTRY[type] || SECTION_REGISTRY[key] || CustomSection;

  return (
    <div
      ref={wrapRef}
      onClickCapture={(e) => {
        if (isPreview || !section?.section_key) return;
        const target = e.target?.closest?.('a, button');
        if (!target) return;
        trackAnalyticsEvent({
          event_type: 'section_click',
          homepage_section_id: section.id || null,
          section_key: section.section_key,
          route_path: '/',
          telemetry_data: { target_label: String(target.innerText || target.getAttribute('aria-label') || 'link').slice(0, 60) },
        });
      }}
    >
      <Component
        section={section}
        visibleSections={visibleSections}
        bootstrap={bootstrap}
        bundle={bundle}
        liveSettings={liveSettings}
        branches={branches}
        onOpenPublication={onOpenPublication}
        isPreview={isPreview}
      />
    </div>
  );
};

export default HomepageSectionRenderer;
