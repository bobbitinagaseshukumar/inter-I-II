-- =====================================================================
-- Migration 057: Multi-Page Website CMS Extension, Templates, Layout,
-- Appearance, Draft/Published Snapshot Isolation & Complete Public Pages
-- =====================================================================

-- 1. Extend existing website_pages without duplicating page systems
ALTER TABLE website_pages
    ADD COLUMN IF NOT EXISTS template_key VARCHAR(80) NOT NULL DEFAULT 'general_information',
    ADD COLUMN IF NOT EXISTS parent_page_id UUID REFERENCES website_pages(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS page_configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS page_visibility VARCHAR(30) NOT NULL DEFAULT 'public',
    ADD COLUMN IF NOT EXISTS published_version INT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS published_snapshot JSONB,
    ADD COLUMN IF NOT EXISTS has_unpublished_draft BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS display_order INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS effective_date DATE,
    ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_wp_status_vis ON website_pages(status, page_visibility, display_order);
CREATE INDEX IF NOT EXISTS idx_wp_parent_order ON website_pages(parent_page_id, display_order);

-- 2. Extend existing website_page_revisions to snapshot layout/appearance/template
ALTER TABLE website_page_revisions
    ADD COLUMN IF NOT EXISTS page_configuration_snapshot JSONB,
    ADD COLUMN IF NOT EXISTS template_key_snapshot VARCHAR(80),
    ADD COLUMN IF NOT EXISTS effective_date_snapshot DATE;

-- 3. Map templates and backfill published_snapshot cleanly for existing PUBLISHED pages
UPDATE website_pages
SET template_key = CASE
        WHEN slug = 'about' THEN 'about_page'
        WHEN slug IN ('about-vision-mission', 'about-leadership', 'privacy-policy', 'terms-and-conditions') THEN 'general_information'
        WHEN slug = 'academics' THEN 'academic_page'
        WHEN slug = 'about-facilities' THEN 'facility_detail'
        ELSE 'general_information'
    END
WHERE template_key = 'general_information';

UPDATE website_pages
SET published_version = COALESCE(version_number, 1),
    effective_date = COALESCE(effective_date, CURRENT_DATE),
    published_snapshot = jsonb_build_object(
        'title', title,
        'slug', slug,
        'page_type', page_type,
        'template', template,
        'template_key', template_key,
        'summary', summary,
        'content_html', content_html,
        'sections_json', COALESCE(sections_json, '[]'::jsonb),
        'page_configuration', COALESCE(page_configuration, '{}'::jsonb),
        'seo_title', seo_title,
        'seo_description', seo_description,
        'seo_keywords', seo_keywords,
        'og_image_url', og_image_url,
        'no_index', no_index,
        'effective_date', COALESCE(effective_date, CURRENT_DATE),
        'version_number', COALESCE(version_number, 1),
        'published_at', COALESCE(published_at, updated_at)
    )
WHERE status = 'PUBLISHED' AND published_snapshot IS NULL;

-- 4. Enrich seeded system pages with clean multi-section structure where minimal seed exists
--    (Zero invented founding dates, awards, or unverified accreditations.)
UPDATE website_pages
SET sections_json = '[
  {"id":"about-hero","type":"hero_banner","title":"About Our Institution","subtitle":"Dedicated Intermediate 1st and 2nd Year education combining conceptual mastery, structured mentorship, and transparent governance.","visible":true,"display_order":1,"layout":"centered","style":{"background":"#0F172A","textColor":"#FFFFFF"}},
  {"id":"about-intro","type":"rich_text_split","title":"College Introduction","body":"Our institution serves Intermediate MPC, BiPC, and allied academic cohorts with disciplined classroom teaching, laboratory practice, and regular guardian communication.","visible":true,"display_order":2,"layout":"two_column"},
  {"id":"about-history","type":"text_block","title":"History & Establishment","body":"Edit this section in the Admin Panel to maintain verified institutional milestones and establishment details approved by the Chairman.","visible":true,"display_order":3},
  {"id":"about-background","type":"text_block","title":"Institutional Background","body":"Structured around clear daily schedules, unit-wise formative assessments, and responsive academic advising for every cohort.","visible":true,"display_order":4},
  {"id":"about-vision-mission","type":"vision_mission_sync","title":"Vision & Mission","subtitle":"Synchronized directly with Institutional Profile settings.","visible":true,"display_order":5},
  {"id":"about-values","type":"feature_cards","title":"Core Values & Educational Philosophy","visible":true,"display_order":6,"items":[{"title":"Academic Integrity","description":"Honest evaluation, original thinking, and disciplined preparation."},{"title":"Structured Mentorship","description":"Close faculty guidance tailored to each learner cohort."},{"title":"Transparent Parent Partnership","description":"Direct attendance, fee, and assessment visibility."}]},
  {"id":"about-objectives","type":"bullet_list","title":"Institutional Objectives","visible":true,"display_order":7,"items":["Deliver syllabus clarity across Intermediate 1st and 2nd Year streams.","Support laboratory experimentation alongside board readiness.","Maintain fair, accessible, and accountable campus administration."]},
  {"id":"about-leadership","type":"leadership_showcase","title":"Leadership Introduction","visible":true,"display_order":8},
  {"id":"about-achievements","type":"achievements_feed","title":"College Achievements","subtitle":"Published highlights approved by the administration.","visible":true,"display_order":9},
  {"id":"about-campus","type":"facilities_showcase","title":"Campus Overview & Why Our Institution","visible":true,"display_order":10},
  {"id":"about-gallery","type":"gallery_strip","title":"Campus Gallery","visible":true,"display_order":11},
  {"id":"about-cta","type":"cta_banner","title":"Admissions & Campus Visits","body":"Explore streams or schedule an official campus visit with our admissions team.","buttonText":"Apply or Enquire","buttonUrl":"/admissions","visible":true,"display_order":12}
]'::jsonb
WHERE slug = 'about' AND jsonb_array_length(COALESCE(sections_json, '[]'::jsonb)) <= 3;

UPDATE website_pages
SET sections_json = '[
  {"id":"vm-hero","type":"hero_banner","title":"Vision, Mission & Core Values","subtitle":"Guiding principles shaping student learning, integrity, and academic rigor.","visible":true,"display_order":1},
  {"id":"vm-sync","type":"vision_mission_sync","title":"Official Institutional Statements","visible":true,"display_order":2},
  {"id":"vm-values","type":"feature_cards","title":"Core Values & Student Development Philosophy","visible":true,"display_order":3,"items":[{"title":"Disciplined Inquiry","description":"Encouraging curiosity grounded in foundational concepts."},{"title":"Ethical Conduct","description":"Responsibility toward peers, faculty, and society."},{"title":"Continuous Growth","description":"Balanced focus on board outcomes and personal maturity."}]},
  {"id":"vm-commitments","type":"bullet_list","title":"Educational Objectives & Institutional Commitments","visible":true,"display_order":4,"items":["Maintain safe, inclusive, well-equipped classrooms and laboratories.","Communicate progress transparently with parents and guardians.","Support every student from enrolment through final examinations."]},
  {"id":"vm-links","type":"cta_banner","title":"Explore Academic Programs","body":"View detailed Intermediate branches, subject combinations, and admission guidance.","buttonText":"Explore Branches","buttonUrl":"/branches","visible":true,"display_order":5}
]'::jsonb
WHERE slug = 'about-vision-mission' AND jsonb_array_length(COALESCE(sections_json, '[]'::jsonb)) <= 3;

UPDATE website_pages
SET sections_json = '[
  {"id":"lead-hero","type":"hero_banner","title":"Leadership & Management","subtitle":"Executive stewardship, academic leadership, and administrative oversight dedicated to student success.","visible":true,"display_order":1},
  {"id":"lead-exec","type":"leadership_showcase","title":"Chairman & Principal Desk","visible":true,"display_order":2},
  {"id":"lead-profiles","type":"leadership_directory","title":"Management, Academic & Administrative Leadership","subtitle":"Profiles approved by the Chairman for public display.","visible":true,"display_order":3}
]'::jsonb
WHERE slug = 'about-leadership' AND jsonb_array_length(COALESCE(sections_json, '[]'::jsonb)) <= 3;

UPDATE website_pages
SET sections_json = '[
  {"id":"acad-hero","type":"hero_banner","title":"Academics & Curriculum Structure","subtitle":"Focused Intermediate 1st and 2nd Year cohorts combining board curriculum mastery, practical labs, and continuous evaluation.","visible":true,"display_order":1},
  {"id":"acad-philosophy","type":"text_block","title":"Academic Philosophy & Teaching Approach","body":"Instruction integrates daily lecture clarity, structured study hours, supervised practical labs, and periodic diagnostic evaluations.","visible":true,"display_order":2},
  {"id":"acad-years","type":"feature_cards","title":"1st Year & 2nd Year Structure","visible":true,"display_order":3,"items":[{"title":"Intermediate 1st Year","description":"Foundational concepts, bridge modules, laboratory orientation, and continuous internal assessment."},{"title":"Intermediate 2nd Year","description":"Advanced subject mastery, practical record completion, and comprehensive board readiness."},{"title":"Academic Support & Mentoring","description":"Doubt-clearing clinics, faculty office hours, and structured study resources."}]},
  {"id":"acad-branches","type":"branches_showcase","title":"Live Academic Branches & Subjects","visible":true,"display_order":4},
  {"id":"acad-exam","type":"text_block","title":"Examination Information & Academic Calendar","body":"Academic milestones, internal test windows, and public examination schedules are published officially via Public Circulars and the Downloads portal without exposing private student records.","visible":true,"display_order":5},
  {"id":"acad-resources","type":"cta_banner","title":"Download Academic Calendars & Syllabi","body":"Access approved public handbooks, syllabi, and important academic notices.","buttonText":"Open Downloads","buttonUrl":"/downloads","visible":true,"display_order":6}
]'::jsonb
WHERE slug = 'academics' AND jsonb_array_length(COALESCE(sections_json, '[]'::jsonb)) <= 3;

UPDATE website_pages
SET sections_json = '[
  {"id":"fac-hero","type":"hero_banner","title":"Campus Facilities & Learning Spaces","subtitle":"Purpose-built libraries, science laboratories, computer labs, classrooms, and student activity infrastructure.","visible":true,"display_order":1},
  {"id":"fac-grid","type":"facilities_showcase","title":"Core Campus Facilities","visible":true,"display_order":2},
  {"id":"fac-gallery","type":"gallery_strip","title":"Campus Infrastructure Gallery","visible":true,"display_order":3}
]'::jsonb
WHERE slug = 'about-facilities' AND jsonb_array_length(COALESCE(sections_json, '[]'::jsonb)) <= 3;

UPDATE website_pages
SET sections_json = '[
  {"id":"life-hero","type":"hero_banner","title":"Campus Life & Student Development","subtitle":"Balanced co-curricular clubs, seminars, cultural festivals, sports, and technical workshops.","visible":true,"display_order":1},
  {"id":"life-pillars","type":"feature_cards","title":"Sports, Cultural, Clubs & Co-Curricular Programs","visible":true,"display_order":2,"items":[{"title":"Sports & Athletics","description":"Organized outdoor and indoor sports activities promoting fitness and teamwork."},{"title":"Cultural & Literary Clubs","description":"Debates, essay writing, arts, and annual college celebrations."},{"title":"Seminars, Workshops & Technical Events","description":"Guest lectures, science exhibitions, competitions, and community outreach."}]},
  {"id":"life-events","type":"events_feed","title":"Upcoming Approved Student Activities","visible":true,"display_order":3},
  {"id":"life-gallery","type":"gallery_strip","title":"Campus Life Photographs","visible":true,"display_order":4}
]'::jsonb
WHERE slug = 'student-life' AND jsonb_array_length(COALESCE(sections_json, '[]'::jsonb)) <= 3;

-- Refresh published_snapshot for pages just enriched so live website immediately reflects the upgraded sections
UPDATE website_pages
SET published_snapshot = jsonb_build_object(
        'title', title,
        'slug', slug,
        'page_type', page_type,
        'template', template,
        'template_key', template_key,
        'summary', summary,
        'content_html', content_html,
        'sections_json', COALESCE(sections_json, '[]'::jsonb),
        'page_configuration', COALESCE(page_configuration, '{}'::jsonb),
        'seo_title', seo_title,
        'seo_description', seo_description,
        'seo_keywords', seo_keywords,
        'og_image_url', og_image_url,
        'no_index', no_index,
        'effective_date', COALESCE(effective_date, CURRENT_DATE),
        'version_number', COALESCE(version_number, 1),
        'published_at', COALESCE(published_at, updated_at)
    )
WHERE status = 'PUBLISHED' AND slug IN ('about', 'about-vision-mission', 'about-leadership', 'academics', 'about-facilities', 'student-life');

-- 5. Seed SEO metadata defaults cleanly for new public page routes
INSERT INTO website_page_seo (route_path, page_key, page_name, seo_title, meta_description, structured_data_type, sitemap_enabled, is_published)
VALUES
    ('/vision-mission', 'vision_mission', 'Vision, Mission & Values', 'Vision, Mission & Core Values', 'Guiding institutional principles, values, and academic commitments.', 'AboutPage', TRUE, TRUE),
    ('/leadership', 'leadership', 'Leadership & Management', 'Leadership & Management Desk', 'Chairman, Principal, and institutional leadership directory.', 'AboutPage', TRUE, TRUE),
    ('/facilities', 'facilities', 'Campus Facilities', 'Campus Facilities & Laboratories', 'Explore college library, science laboratories, computer labs, classrooms, and sports facilities.', 'WebPage', TRUE, TRUE),
    ('/campus-life', 'campus_life', 'Campus Life', 'Student Campus Life & Activities', 'Sports, cultural clubs, seminars, technical activities, and holistic student development.', 'WebPage', TRUE, TRUE),
    ('/branches', 'branches', 'Academic Branches', 'Academic Branches & Streams', 'Explore Intermediate 1st and 2nd Year branches, subjects, and eligibility.', 'CollectionPage', TRUE, TRUE),
    ('/circulars', 'circulars', 'Public Circulars & Notices', 'Official Circulars & Public Notices', 'Published public academic, examination, admission, and holiday circulars.', 'CollectionPage', TRUE, TRUE),
    ('/faq', 'faq', 'Frequently Asked Questions', 'College Admissions & Academic FAQs', 'Answers to common questions about admissions, academics, exams, fees, and campus facilities.', 'WebPage', TRUE, TRUE)
ON CONFLICT (route_path) DO NOTHING;
