import React from 'react';
import { AnnouncementBarSection, HeroSection } from './sections/HeroAndAnnouncement';
import { StatisticsSection, CollegeIntroSection, StudentFeaturesSection } from './sections/OverviewAndStats';
import { AcademicProgramsSection, FeaturedFacultySection, FacilitiesSection, CampusLifeSection } from './sections/AcademicsAndCampus';
import { NoticesSection, NewsSection, GallerySection, AchievementsSection, ReviewsSection } from './sections/DispatchesAndCommunity';
import { AdmissionCTASection, ContactSection, CustomSection } from './sections/EngagementAndCustom';

const SECTION_REGISTRY = {
  announcement_bar: AnnouncementBarSection,
  hero: HeroSection,
  stats: StatisticsSection,
  notices: NoticesSection,
  about: CollegeIntroSection,
  branches: AcademicProgramsSection,
  student_features: StudentFeaturesSection,
  why_choose: StudentFeaturesSection,
  faculty_highlights: FeaturedFacultySection,
  facilities: FacilitiesSection,
  campus_life: CampusLifeSection,
  events: CampusLifeSection,
  news: NewsSection,
  timetables: NewsSection,
  exams: NewsSection,
  holidays: NewsSection,
  gallery: GallerySection,
  achievements: AchievementsSection,
  reviews: ReviewsSection,
  admissions_cta: AdmissionCTASection,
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

  if (DISPATCH_KEYS.includes(key) && key !== firstVisibleDispatchKey) {
    return null;
  }
  if (key === 'calendar') return null;

  const Component = SECTION_REGISTRY[type] || SECTION_REGISTRY[key] || CustomSection;

  return (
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
  );
};

export default HomepageSectionRenderer;
