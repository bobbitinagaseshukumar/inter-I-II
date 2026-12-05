import { db, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { sanitizeRichHtml, sanitizePlainText, sanitizeSafeUrl, sanitizeBuilderSections } from '../utils/htmlSanitizer.js';
import { cache } from '../utils/cache.js';
import { HomepageExpansionService, HOMEPAGE_SECTION_TYPES_REGISTRY } from './homepageExpansion.service.js';
import { EnquiryService } from './enquiry.service.js';
import { MediaLibraryService } from './mediaLibrary.service.js';

function invalidatePublicCaches() {
  try {
    cache.del('public_homepage_bundle');
    cache.del('public_cms_bootstrap');
    cache.del('public:homepage:bundle');
    cache.del('public:cms:bootstrap');
    cache.del('public:cache:versions');
    cache.invalidatePrefix('public:');
    cache.invalidatePrefix('settings:');
    db.query(`UPDATE college_settings SET bootstrap_content_version = bootstrap_content_version + 1, theme_content_version = theme_content_version + 1`).catch(() => {});
  } catch {
    // Non-blocking cache invalidation
  }
}

async function logCmsActivity(clientOrDb, actor, { entityType, entityId, action, summary, metadata = {}, ip = null }) {
  await clientOrDb.query(
    `INSERT INTO website_activity_logs (actor_id, actor_name, actor_role, entity_type, entity_id, action, summary, metadata, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      actor?.id || null,
      actor?.name || actor?.email || 'CMS Admin',
      actor?.role || 'chairman',
      entityType,
      entityId ? String(entityId) : null,
      action,
      sanitizePlainText(summary || action),
      JSON.stringify(metadata || {}),
      ip || null,
    ]
  );
}

async function recordContentRevision(clientOrDb, { entityType, entityId, previousContent = null, newContent = null, versionNumber = 1, summary = '', user = null }) {
  await clientOrDb.query(
    `INSERT INTO website_content_revisions (entity_type, entity_id, previous_content, new_content, version_number, change_summary, changed_by, changed_by_name)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      entityType,
      String(entityId),
      previousContent ? JSON.stringify(previousContent) : null,
      newContent ? JSON.stringify(newContent) : null,
      Number(versionNumber) || 1,
      sanitizePlainText(summary || `${entityType} updated`),
      user?.id || null,
      user?.name || user?.email || 'Chairman CMS',
    ]
  ).catch(() => {});
}

function formatBootstrapSettings(s = {}) {
  return {
    collegeName: s.college_name,
    shortName: s.short_name || s.college_name,
    tagline: s.tagline,
    code: s.code,
    logoUrl: s.logo_url,
    faviconUrl: s.favicon_url,
    address: s.address,
    phone: s.phone,
    altPhone: s.alt_phone,
    email: s.email,
    admissionPhone: s.admission_phone,
    admissionEmail: s.admission_email,
    supportEmail: s.support_email,
    officeHours: s.office_hours,
    website: s.website,
    estdYear: s.estd_year,
    accreditationText: s.accreditation_text,
    footerText: s.footer_text,
    principalName: s.principal_name,
    principalMessage: s.principal_message,
    principalPhotoUrl: s.principal_photo_url,
    chairmanName: s.chairman_name,
    chairmanMessage: s.chairman_message,
    chairmanPhotoUrl: s.chairman_photo_url,
    aboutText: s.about_text,
    visionText: s.vision_text,
    missionText: s.mission_text,
    heroTitle: s.hero_title,
    heroSubtitle: s.hero_subtitle,
    heroCtaText: s.hero_cta_text,
    heroImageUrl: s.hero_image_url,
    heroVideoUrl: s.hero_video_url,
    admissionsOpen: s.admissions_open,
    admissionDeadline: s.admission_deadline,
    admissionFee: s.admission_fee,
    showToppersOnHomepage: s.show_toppers_on_homepage !== false,
    homepageHeroSlides: s.homepage_hero_slides || [],
    leadershipProfiles: s.leadership_profiles || [],
    primaryColor: s.appearance_config?.primaryColor || s.primary_color || '#183B56',
    secondaryColor: s.appearance_config?.secondaryColor || s.secondary_color || '#0F1E33',
    accentColor: s.appearance_config?.accentColor || s.accent_color || '#2563EB',
    fontFamily: s.appearance_config?.bodyFont || s.font_family || 'Inter',
    appearanceConfig: s.appearance_config || {},
    footerConfig: s.footer_config || {},
    socialLinks: s.social_links || {},
    footerColumns: s.footer_columns || [],
    themeConfig: s.theme_config || {},
    admissionsBannerConfig: s.admissions_banner_config || {},
    facilitiesShowcase: s.facilities_showcase || [],
    quickStats: s.quick_stats || [],
    campusMapEmbedUrl: s.campus_map_embed_url,
    seoDefaultTitle: s.seo_default_title,
    seoDefaultDescription: s.seo_default_description,
    seoKeywords: s.seo_keywords,
    ogDefaultImageUrl: s.og_default_image_url,
    robotsIndexable: s.robots_indexable !== false,
  };
}

function buildNavTree(rows) {
  const map = new Map();
  const roots = [];
  for (const r of rows) {
    map.set(r.id, { ...r, children: [] });
  }
  for (const r of rows) {
    const node = map.get(r.id);
    if (r.parent_id && map.has(r.parent_id)) {
      map.get(r.parent_id).children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

const PAGE_TEMPLATES_REGISTRY = [
  { key: 'about_page', name: 'About Page Template', description: 'Institutional overview, heritage, vision & mission, leadership, and achievements.', layout: 'standard', starterSections: [{ id: 'tpl-hero', type: 'hero_banner', title: 'About Institution', subtitle: 'Overview & educational purpose', visible: true }, { id: 'tpl-vm', type: 'vision_mission_sync', title: 'Vision & Mission', visible: true }] },
  { key: 'academic_page', name: 'Academic Page Template', description: 'Curriculum structure, year breakdown, faculty support, and exam info.', layout: 'standard', starterSections: [{ id: 'tpl-hero', type: 'hero_banner', title: 'Academic Programs', subtitle: 'Structured Intermediate curriculum', visible: true }, { id: 'tpl-branches', type: 'branches_showcase', title: 'Academic Branches', visible: true }] },
  { key: 'branch_detail', name: 'Branch Detail Template', description: 'Dedicated stream showcase with subjects, eligibility, and admission CTA.', layout: 'standard', starterSections: [{ id: 'tpl-hero', type: 'hero_banner', title: 'Program Overview', visible: true }, { id: 'tpl-branches', type: 'branches_showcase', title: 'Subjects & Intake', visible: true }] },
  { key: 'faculty_profile', name: 'Faculty Profile Template', description: 'Spotlight profile layout for faculty leadership & academic mentors.', layout: 'standard', starterSections: [{ id: 'tpl-hero', type: 'hero_banner', title: 'Faculty & Mentors', visible: true }, { id: 'tpl-lead', type: 'leadership_showcase', title: 'Academic Mentors', visible: true }] },
  { key: 'facility_detail', name: 'Facility Detail Template', description: 'Campus facilities showcase with photo gallery, key highlights & links.', layout: 'standard', starterSections: [{ id: 'tpl-hero', type: 'hero_banner', title: 'Campus Facilities', visible: true }, { id: 'tpl-fac', type: 'facilities_showcase', title: 'Laboratories & Infrastructure', visible: true }] },
  { key: 'news_article', name: 'News Article Template', description: 'Structured editorial article with hero photograph and related actions.', layout: 'standard', starterSections: [{ id: 'tpl-hero', type: 'hero_banner', title: 'Institutional News', visible: true }, { id: 'tpl-body', type: 'text_block', title: 'Article Summary', body: 'Write key institutional updates here.', visible: true }] },
  { key: 'event_detail', name: 'Event Detail Template', description: 'Event spotlight with schedule highlights and campus photo gallery.', layout: 'standard', starterSections: [{ id: 'tpl-hero', type: 'hero_banner', title: 'Campus Event', visible: true }, { id: 'tpl-events', type: 'events_feed', title: 'Event Schedule', visible: true }] },
  { key: 'gallery_album', name: 'Gallery Album Template', description: 'Visual showcase layout featuring curated Campus Media Library galleries.', layout: 'full_width', starterSections: [{ id: 'tpl-hero', type: 'hero_banner', title: 'Campus Gallery', visible: true }, { id: 'tpl-gal', type: 'gallery_strip', title: 'Photo Showcase', visible: true }] },
  { key: 'general_information', name: 'General Information Template', description: 'Clean editorial page with heading, formatted copy, FAQs, and CTA.', layout: 'standard', starterSections: [{ id: 'tpl-hero', type: 'hero_banner', title: 'Institutional Information', visible: true }, { id: 'tpl-faq', type: 'faq_list', title: 'Related Questions', visible: true }] },
  { key: 'custom_landing', name: 'Custom Landing Page Template', description: 'Flexible multi-block landing page compatible with Custom Section Builder blocks.', layout: 'full_width', starterSections: [{ id: 'tpl-hero', type: 'hero_banner', title: 'Featured Initiative', visible: true }, { id: 'tpl-cards', type: 'feature_cards', title: 'Key Highlights', visible: true, items: [{ title: 'Highlight 1', description: 'Edit highlight details.' }] }] },
];

function buildPagePublishedSnapshot(row) {
  return {
    title: row.title,
    slug: row.slug,
    page_type: row.page_type,
    template: row.template,
    template_key: row.template_key || 'general_information',
    summary: row.summary,
    content_html: row.content_html,
    sections_json: Array.isArray(row.sections_json) ? row.sections_json : [],
    page_configuration: row.page_configuration && typeof row.page_configuration === 'object' ? row.page_configuration : {},
    seo_title: row.seo_title,
    seo_description: row.seo_description,
    seo_keywords: row.seo_keywords,
    og_image_url: row.og_image_url,
    no_index: Boolean(row.no_index),
    effective_date: row.effective_date || null,
    version_number: Number(row.version_number) || 1,
    published_at: row.published_at || new Date().toISOString(),
  };
}

async function assertReferencedMediaExist(clientOrDb, sectionsJson = [], pageConfig = {}) {
  const candidateIds = new Set();
  const scan = (val) => {
    if (!val || typeof val !== 'object') return;
    if (Array.isArray(val)) {
      val.forEach(scan);
      return;
    }
    for (const [k, v] of Object.entries(val)) {
      if ((k === 'mediaId' || k === 'media_id' || k === 'mediaAssetId') && typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v)) {
        candidateIds.add(v);
      } else if (v && typeof v === 'object') {
        scan(v);
      }
    }
  };
  scan(sectionsJson);
  scan(pageConfig);
  if (candidateIds.size === 0) return;
  const ids = Array.from(candidateIds);
  const res = await clientOrDb.query(
    `SELECT id FROM media_assets WHERE id = ANY($1::uuid[]) AND COALESCE(is_deleted, FALSE) = FALSE`,
    [ids]
  );
  if (res.rows.length < ids.length) {
    const found = new Set(res.rows.map((r) => String(r.id)));
    const missing = ids.filter((id) => !found.has(id));
    throw ApiError.badRequest(`Referenced media asset not found or deleted: ${missing.join(', ')}`, 'INVALID_MEDIA_REFERENCE');
  }
}

export class CmsService {
  // =========================================================================
  // 1. PUBLIC WEBSITE BOOTSTRAP & DYNAMIC PAGES (ANONYMOUS SAFE, NO DRAFTS)
  // =========================================================================

  static async promoteDueScheduledPages() {
    return cache.wrap('public:cms:page-sched-check', 30_000, async () => {
      const dueRes = await db
        .query(
          `SELECT * FROM website_pages
           WHERE status = 'SCHEDULED' AND COALESCE(scheduled_for, publish_at) IS NOT NULL AND COALESCE(scheduled_for, publish_at) <= NOW()`
        )
        .catch(() => ({ rows: [] }));
      for (const row of dueRes.rows) {
        const snap = buildPagePublishedSnapshot({ ...row, published_at: new Date().toISOString() });
        await db
          .query(
            `UPDATE website_pages
             SET status = 'PUBLISHED', published_at = NOW(), published_version = version_number,
                 published_snapshot = $1, has_unpublished_draft = FALSE, updated_at = NOW()
             WHERE id = $2`,
            [JSON.stringify(snap), row.id]
          )
          .catch(() => {});
      }
      if (dueRes.rows.length > 0) invalidatePublicCaches();
      return true;
    });
  }

  static async promoteDueScheduledHomepage() {
    return cache.wrap('public:cms:sched-check', 30_000, async () => {
      const dueRes = await db.query(
        `SELECT id FROM website_homepage_configurations
         WHERE status = 'SCHEDULED' AND scheduled_at IS NOT NULL AND scheduled_at <= NOW()
         ORDER BY scheduled_at ASC LIMIT 1`
      ).catch(() => ({ rows: [] }));
      if (dueRes.rows.length > 0) {
        await this.restoreHomepageVersion(dueRes.rows[0].id, { publishNow: true }, { id: null, name: 'Scheduler', role: 'system' }, null).catch(() => {});
      }
      return true;
    });
  }

  static async getPublicBootstrap() {
    await this.promoteDueScheduledHomepage();
    await this.promoteDueScheduledPages();
    return cache.wrap('public:cms:bootstrap', 30_000, async () => {
      const [settingsRes, navRes, sectionsRes, heroRes, announcementRes, footerPagesRes, facultyRows, reviewsRes, albumsRes, branchesRows, expandedData] = await Promise.all([
        db.query(`SELECT * FROM college_settings ORDER BY id ASC LIMIT 1`),
        db.query(`
          SELECT id, menu_location, parent_id, label, url, page_slug, description, target, destination_type, badge_text, display_order, is_cta
          FROM website_navigation_items
          WHERE is_visible = TRUE
          ORDER BY display_order ASC, created_at ASC
        `),
        db.query(`
          SELECT id, section_key, COALESCE(section_type, section_key) AS section_type, display_name, is_visible, display_order, heading, subheading, max_items, layout_style, section_config, COALESCE(style_config, '{}'::jsonb) AS style_config, status, updated_at
          FROM homepage_section_settings
          WHERE is_visible = TRUE AND COALESCE(status, 'PUBLISHED') = 'PUBLISHED'
          ORDER BY display_order ASC, section_key ASC
        `),
        db.query(`
          SELECT id, title, subtitle, badge_text, image_url, mobile_image_url, cta_text, cta_url, secondary_cta_text, secondary_cta_url, placement, display_order
          FROM website_banners
          WHERE status = 'published' AND is_active = TRUE AND placement = 'hero'
            AND (starts_at IS NULL OR starts_at <= NOW())
            AND (ends_at IS NULL OR ends_at >= NOW())
          ORDER BY display_order ASC, created_at DESC
        `),
        db.query(`
          SELECT id, title, subtitle, badge_text, cta_text, cta_url, display_order
          FROM website_banners
          WHERE status = 'published' AND is_active = TRUE AND placement = 'announcement_bar'
            AND (starts_at IS NULL OR starts_at <= NOW())
            AND (ends_at IS NULL OR ends_at >= NOW())
          ORDER BY display_order ASC, created_at DESC
        `),
        db.query(`
          SELECT id, title, slug, page_type
          FROM website_pages
          WHERE status = 'PUBLISHED' AND show_in_menu = TRUE AND (publish_at IS NULL OR publish_at <= NOW())
          ORDER BY title ASC
        `),
        this.listPublicFaculty().then((rows) => rows.slice(0, 12)).catch(() => []),
        db.query(`
          SELECT id, author_name, affiliation_type, rating, review_text, branch, admin_response, created_at
          FROM college_reviews
          WHERE status = 'approved'
          ORDER BY created_at DESC
          LIMIT 12
        `).catch(() => ({ rows: [] })),
        db.query(`
          SELECT id, title, slug, description, category, cover_image_url, event_date
          FROM website_gallery_albums
          WHERE status = 'published'
          ORDER BY is_featured DESC, display_order ASC, created_at DESC
          LIMIT 8
        `).catch(() => ({ rows: [] })),
        this.listPublicBranches().catch(() => []),
        HomepageExpansionService.getExpandedPublicBootstrapData().catch(() => ({
          publicEvents: [],
          academicCalendar: [],
          publicDocuments: [],
          admissionCampaigns: [],
          faqs: [],
          librarySummary: { total_titles: 0, total_volumes: 0 },
          newsletterConfigured: false,
        })),
      ]);

      const s = settingsRes.rows[0] || {};
      const headerItems = buildNavTree(navRes.rows.filter((r) => r.menu_location === 'header'));

      return {
        settings: formatBootstrapSettings(s),
        navigation: {
          header: headerItems,
          customMenuPages: footerPagesRes.rows,
        },
        sections: sectionsRes.rows,
        heroBanners: heroRes.rows,
        announcementBars: announcementRes.rows,
        featuredFaculty: facultyRows,
        reviews: reviewsRes.rows,
        galleryAlbums: albumsRes.rows,
        branches: branchesRows,
        ...expandedData,
      };
    });
  }

  static async getPublicPageBySlug(slug) {
    const normalized = String(slug || '').trim().toLowerCase();
    if (!normalized) throw ApiError.notFound('Page not found');
    await this.promoteDueScheduledPages();

    return cache.wrap(`public:page:${normalized}`, 60_000, async () => {
      const res = await db.query(
        `SELECT id, title, slug, page_type, template, template_key, parent_page_id,
                page_configuration, page_visibility, summary, content_html, sections_json,
                seo_title, seo_description, seo_keywords, og_image_url, no_index,
                effective_date, publish_at, published_at, updated_at, version_number, published_version, published_snapshot
         FROM website_pages
         WHERE LOWER(slug) = $1
           AND status = 'PUBLISHED'
           AND COALESCE(page_visibility, 'public') <> 'hidden'
           AND (publish_at IS NULL OR publish_at <= NOW())
         LIMIT 1`,
        [normalized]
      );

      if (res.rows.length === 0) {
        throw ApiError.notFound('Published page not found');
      }

      const row = res.rows[0];
      const snap = row.published_snapshot && typeof row.published_snapshot === 'object' ? row.published_snapshot : null;
      if (snap) {
        return {
          ...row,
          ...snap,
          id: row.id,
          slug: row.slug,
          page_type: snap.page_type || row.page_type,
          template: snap.template || row.template,
          template_key: snap.template_key || row.template_key,
          published_version: row.published_version,
          published_snapshot: undefined,
        };
      }
      const { published_snapshot: _omit, ...safeRow } = row;
      return safeRow;
    });
  }

  static async getPublicCirculars({ category = 'all', search = '' } = {}) {
    const cleanCat = String(category || 'all').trim().toLowerCase();
    const cleanSearch = String(search || '').trim().toLowerCase();
    const items = await cache.wrap(`public:circulars:${cleanCat}:${cleanSearch.slice(0, 40)}`, 30_000, async () => {
      const [updatesRes, pubRes] = await Promise.all([
        db
          .query(
            `SELECT id, title, slug, short_description AS description, content AS body, category, priority,
                    image_url, attachment_url, destination, published_at, expires_at, is_featured, created_at
             FROM website_homepage_updates
             WHERE publication_status = 'published'
               AND is_visible = TRUE
               AND COALESCE(LOWER(audience_type), 'public') = 'public'
               AND (published_at IS NULL OR published_at <= NOW())
               AND (expires_at IS NULL OR expires_at >= NOW())
             ORDER BY is_pinned DESC, is_featured DESC, COALESCE(published_at, created_at) DESC
             LIMIT 120`
          )
          .catch(() => ({ rows: [] })),
        db
          .query(
            `SELECT id, title, slug, summary AS description, content_body AS body, content_type AS category,
                    featured_image_url AS image_url, publish_at AS published_at, created_at
             FROM college_publications
             WHERE status = 'published' AND content_type IN ('notice', 'holiday')
             ORDER BY COALESCE(publish_at, created_at) DESC
             LIMIT 80`
          )
          .catch(() => ({ rows: [] })),
      ]);

      const merged = [
        ...updatesRes.rows.map((u) => ({
          id: `upd-${u.id}`,
          title: u.title,
          slug: u.slug,
          description: u.description,
          category: String(u.category || 'general').toLowerCase(),
          priority: u.priority || 'normal',
          attachment_url: u.attachment_url,
          image_url: u.image_url,
          destination: u.destination || null,
          published_at: u.published_at || u.created_at,
          expires_at: u.expires_at || null,
          is_featured: Boolean(u.is_featured),
          source: 'homepage_updates',
        })),
        ...pubRes.rows.map((p) => ({
          id: `pub-${p.id}`,
          title: p.title,
          slug: p.slug,
          description: p.description,
          category: p.category === 'holiday' ? 'holiday' : 'general',
          priority: 'normal',
          attachment_url: p.attachment_url,
          image_url: p.image_url,
          published_at: p.published_at || p.created_at,
          expires_at: null,
          is_featured: false,
          source: 'college_publications',
        })),
      ];

      return merged.filter((item) => {
        if (cleanCat && cleanCat !== 'all') {
          if (cleanCat === 'circular' || cleanCat === 'general') {
            if (!['circular', 'notice', 'general', 'urgent'].includes(item.category)) return false;
          } else if (item.category !== cleanCat) {
            return false;
          }
        }
        if (cleanSearch) {
          const hay = `${item.title || ''} ${item.description || ''} ${item.category || ''}`.toLowerCase();
          if (!hay.includes(cleanSearch)) return false;
        }
        return true;
      });
    });
    return items;
  }

  static async getPublicFaqs({ category = 'all', search = '' } = {}) {
    const cleanCat = String(category || 'all').trim().toLowerCase();
    const cleanSearch = String(search || '').trim().toLowerCase();
    return cache.wrap(`public:faqs:${cleanCat}:${cleanSearch.slice(0, 40)}`, 60_000, async () => {
      const res = await db.query(
        `SELECT id, category, question, answer_html, link_url, link_label, is_featured, display_order
         FROM website_faqs
         WHERE is_visible = TRUE
         ORDER BY is_featured DESC, display_order ASC, created_at ASC`
      );
      return res.rows.filter((f) => {
        if (cleanCat && cleanCat !== 'all' && String(f.category || '').toLowerCase() !== cleanCat) return false;
        if (cleanSearch) {
          const hay = `${f.question || ''} ${f.answer_html || ''} ${f.category || ''}`.toLowerCase();
          if (!hay.includes(cleanSearch)) return false;
        }
        return true;
      });
    });
  }

  // =========================================================================
  // 2. PUBLIC BRANCHES, PRIVACY-SAFE FACULTY, ADMISSIONS, EVENTS, GALLERY, DOWNLOADS
  // =========================================================================

  static async listPublicBranches() {
    const [branchRes, subjectRes] = await Promise.all([
      db.query(`
        SELECT b.id, b.code, b.name, b.display_name, b.branch_category, b.description,
               b.eligibility_criteria, b.seat_capacity, b.coordinator_name,
               b.public_slug, b.public_summary, b.career_outcomes, b.highlights, b.brochure_url,
               b.seo_title, b.seo_description, d.name AS department_name
        FROM branches b
        LEFT JOIN departments d ON d.id = b.department_id
        WHERE b.is_deleted = FALSE
          AND b.is_active = TRUE
          AND COALESCE(b.show_on_website, TRUE) = TRUE
        ORDER BY b.id ASC
      `),
      db.query(`
        SELECT s.id, s.code, s.name, s.branch_id, s.year_id,
               CASE WHEN s.is_practical THEN 'Practical' ELSE 'Core Theory' END AS subject_type,
               y.name AS year_name
        FROM subjects s
        LEFT JOIN years y ON y.id = s.year_id
        WHERE COALESCE(s.is_active, TRUE) = TRUE
        ORDER BY s.year_id ASC NULLS LAST, s.name ASC
      `),
    ]);

    const subjectsByBranch = new Map();
    for (const s of subjectRes.rows) {
      if (!s.branch_id) continue;
      if (!subjectsByBranch.has(s.branch_id)) subjectsByBranch.set(s.branch_id, []);
      subjectsByBranch.get(s.branch_id).push({
        id: s.id,
        code: s.code,
        name: s.name,
        subject_type: s.subject_type,
        year_name: s.year_name || (s.year_id === 2 ? '2nd Year' : '1st Year'),
      });
    }

    return branchRes.rows.map((b) => ({
      ...b,
      slug: b.public_slug || String(b.code).toLowerCase(),
      subjects: subjectsByBranch.get(b.id) || [],
    }));
  }

  static async getPublicBranchBySlug(slug) {
    const branches = await this.listPublicBranches();
    const target = String(slug || '').trim().toLowerCase();
    const branch = branches.find(
      (b) => String(b.slug).toLowerCase() === target || String(b.code).toLowerCase() === target
    );
    if (!branch) throw ApiError.notFound('Academic branch not found');

    const faculty = await this.listPublicFaculty({ branchId: branch.id });
    return { ...branch, faculty };
  }

  /**
   * STRICT PRIVACY GUARD:
   * Only returns faculty with is_public_visible = TRUE, is_active = TRUE, is_deleted = FALSE.
   * NEVER selects contact_phone, official_email, personal_email, addresses, salary, emergency_contact, or user_id.
   */
  static async listPublicFaculty({ departmentId, branchId, search } = {}) {
    const params = [];
    const conds = [
      `fp.is_deleted = FALSE`,
      `fp.is_active = TRUE`,
      `COALESCE(fp.is_public_visible, TRUE) = TRUE`,
    ];

    if (departmentId) {
      params.push(parseInt(departmentId, 10));
      conds.push(`fp.department_id = $${params.length}`);
    }

    if (branchId) {
      params.push(parseInt(branchId, 10));
      conds.push(`EXISTS (
        SELECT 1 FROM faculty_assignments fa
        WHERE fa.faculty_id = fp.id AND fa.branch_id = $${params.length}
      )`);
    }

    if (search) {
      params.push(`%${String(search).trim()}%`);
      conds.push(`(fp.first_name ILIKE $${params.length} OR fp.last_name ILIKE $${params.length} OR fp.designation ILIKE $${params.length} OR fp.specialization ILIKE $${params.length})`);
    }

    const res = await db.query(
      `SELECT
          fp.id,
          fp.public_slug,
          fp.first_name,
          fp.last_name,
          fp.designation,
          fp.qualifications,
          fp.specialization,
          fp.years_of_experience,
          COALESCE(fp.public_bio, fp.bio) AS public_bio,
          fp.profile_photo_url AS photo_url,
          fp.show_subjects_public,
          d.id AS department_id,
          d.name AS department_name
       FROM faculty_profiles fp
       LEFT JOIN departments d ON d.id = fp.department_id
       WHERE ${conds.join(' AND ')}
       ORDER BY COALESCE(fp.public_display_order, 0) ASC, fp.designation ASC, fp.first_name ASC`,
      params
    );

    // Attach public subject titles ONLY when show_subjects_public is TRUE
    const subjRes = await db.query(`
      SELECT fa.faculty_id, array_agg(DISTINCT s.name) AS subject_names, array_agg(DISTINCT b.code) AS branch_codes
      FROM faculty_assignments fa
      LEFT JOIN subjects s ON s.id = fa.subject_id
      LEFT JOIN branches b ON b.id = fa.branch_id
      GROUP BY fa.faculty_id
    `);

    const subjMap = new Map(subjRes.rows.map((r) => [r.faculty_id, r]));

    return res.rows.map((row) => {
      const extra = subjMap.get(row.id);
      return {
        id: row.id,
        slug: row.public_slug || row.id,
        full_name: `${row.first_name} ${row.last_name}`.trim(),
        first_name: row.first_name,
        last_name: row.last_name,
        designation: row.designation,
        qualifications: row.qualifications,
        specialization: row.specialization,
        years_of_experience: row.years_of_experience,
        bio: row.public_bio,
        photo_url: row.photo_url,
        department_id: row.department_id,
        department_name: row.department_name,
        subjects: row.show_subjects_public && extra?.subject_names ? extra.subject_names.filter(Boolean) : [],
        branches: extra?.branch_codes ? extra.branch_codes.filter(Boolean) : [],
      };
    });
  }

  static async getPublicFacultyBySlug(slug) {
    const list = await this.listPublicFaculty();
    const target = String(slug || '').trim().toLowerCase();
    const item = list.find(
      (f) => String(f.slug).toLowerCase() === target || String(f.id).toLowerCase() === target
    );
    if (!item) throw ApiError.notFound('Faculty profile not found');
    return item;
  }

  static async getPublicAdmissionsInfo() {
    const [settingsRes, campaignsRes, docsRes, branches] = await Promise.all([
      db.query(`SELECT admissions_open, admission_deadline, admission_fee, admission_phone, admission_email, admissions_banner_config FROM college_settings ORDER BY id ASC LIMIT 1`),
      db.query(`
        SELECT id, title, description, start_date, end_date, application_fee, status, prospectus_url, available_branches
        FROM admission_campaigns
        WHERE COALESCE(status, 'active') IN ('active', 'open', 'published')
        ORDER BY created_at DESC LIMIT 5
      `).catch(() => ({ rows: [] })),
      db.query(`
        SELECT id, title, slug, category, description, file_url, file_size_label, academic_year
        FROM website_public_documents
        WHERE status = 'published' AND category IN ('prospectus', 'admission_form', 'scholarship_form')
        ORDER BY display_order ASC
      `).catch(() => ({ rows: [] })),
      this.listPublicBranches(),
    ]);

    return {
      settings: settingsRes.rows[0] || {},
      campaigns: campaignsRes.rows,
      documents: docsRes.rows,
      branches,
    };
  }

  static async listPublicGalleryAlbums() {
    const [albumsRes, mediaRes] = await Promise.all([
      db.query(`
        SELECT a.id, a.title, a.slug, a.description, a.category, a.cover_image_url, a.event_date, a.is_featured, a.display_order,
               COUNT(m.id)::int AS item_count
        FROM website_gallery_albums a
        LEFT JOIN media_assets m ON m.album_id = a.id AND m.is_published = TRUE
        WHERE a.status = 'published'
        GROUP BY a.id
        ORDER BY a.is_featured DESC, a.display_order ASC, a.created_at DESC
      `),
      db.query(`
        SELECT id, title, category, file_type, url, alt_text, caption, gallery_group, album_id, is_featured, created_at
        FROM media_assets
        WHERE is_published = TRUE
        ORDER BY is_featured DESC, display_order ASC, created_at DESC
        LIMIT 60
      `),
    ]);

    return {
      albums: albumsRes.rows,
      media: mediaRes.rows,
    };
  }

  static async getPublicGalleryAlbumBySlug(slug) {
    const albumRes = await db.query(
      `SELECT id, title, slug, description, category, cover_image_url, event_date, is_featured
       FROM website_gallery_albums
       WHERE LOWER(slug) = $1 AND status = 'published'
       LIMIT 1`,
      [String(slug || '').trim().toLowerCase()]
    );
    if (albumRes.rows.length === 0) throw ApiError.notFound('Gallery album not found');
    const album = albumRes.rows[0];

    const mediaRes = await db.query(
      `SELECT id, title, category, file_type, url, alt_text, caption, created_at
       FROM media_assets
       WHERE is_published = TRUE AND (album_id = $1 OR LOWER(gallery_group) = LOWER($2))
       ORDER BY display_order ASC, created_at DESC`,
      [album.id, album.title]
    );

    return { album, items: mediaRes.rows };
  }

  static async listPublicDocuments({ category, academicYear } = {}) {
    const params = [];
    const conds = [`status = 'published'`];
    if (category && category !== 'all') {
      params.push(category);
      conds.push(`category = $${params.length}`);
    }
    if (academicYear && academicYear !== 'all') {
      params.push(academicYear);
      conds.push(`academic_year = $${params.length}`);
    }
    const res = await db.query(
      `SELECT id, title, slug, category, description, file_url, file_size_label, academic_year, branch_code, download_count, is_featured
       FROM website_public_documents
       WHERE ${conds.join(' AND ')}
       ORDER BY is_featured DESC, display_order ASC, created_at DESC`,
      params
    );
    return res.rows;
  }

  static async recordPublicDocumentDownload(slugOrId) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    const res = await db.query(
      `UPDATE website_public_documents
       SET download_count = download_count + 1
       WHERE ${isUuid ? 'id = $1' : 'LOWER(slug) = LOWER($1)'} AND status = 'published'
       RETURNING id, title, slug, file_url, download_count`,
      [slugOrId]
    );
    if (res.rows.length === 0) throw ApiError.notFound('Published document not found');
    return res.rows[0];
  }

  static async submitContactEnquiry(payload, meta = {}) {
    return EnquiryService.submitPublicEnquiry({ ...payload, consent: payload.consent !== false }, meta);
  }

  static async resolveRedirect(fromPath) {
    const cleanPath = String(fromPath || '').trim();
    if (!cleanPath) return null;
    const res = await db.query(
      `UPDATE website_redirects
       SET hit_count = hit_count + 1
       WHERE LOWER(from_path) = LOWER($1) AND is_active = TRUE
       RETURNING from_path, to_path, status_code`,
      [cleanPath]
    );
    return res.rows[0] || null;
  }

  static async generateSitemapXml(baseUrl = 'https://collegeportal.edu') {
    const origin = String(baseUrl).replace(/\/+$/, '');
    const [pagesRes, branches, pubRes, albumsRes] = await Promise.all([
      db.query(`
        SELECT slug, updated_at FROM website_pages
        WHERE status = 'PUBLISHED' AND no_index = FALSE AND COALESCE(page_visibility, 'public') = 'public' AND (publish_at IS NULL OR publish_at <= NOW())
        ORDER BY updated_at DESC
      `),
      this.listPublicBranches(),
      db.query(`
        SELECT slug, content_type, updated_at FROM college_publications
        WHERE status = 'published' AND content_type IN ('news', 'event')
        ORDER BY updated_at DESC LIMIT 100
      `),
      db.query(`SELECT slug, updated_at FROM website_gallery_albums WHERE status = 'published' ORDER BY updated_at DESC`),
    ]);

    const urls = [
      { loc: `${origin}/`, changefreq: 'daily', priority: '1.0' },
      { loc: `${origin}/about`, changefreq: 'monthly', priority: '0.8' },
      { loc: `${origin}/academics/branches`, changefreq: 'weekly', priority: '0.9' },
      { loc: `${origin}/faculty`, changefreq: 'weekly', priority: '0.8' },
      { loc: `${origin}/admissions`, changefreq: 'daily', priority: '0.95' },
      { loc: `${origin}/events`, changefreq: 'weekly', priority: '0.8' },
      { loc: `${origin}/news`, changefreq: 'weekly', priority: '0.8' },
      { loc: `${origin}/gallery`, changefreq: 'monthly', priority: '0.7' },
      { loc: `${origin}/downloads`, changefreq: 'monthly', priority: '0.7' },
      { loc: `${origin}/contact`, changefreq: 'monthly', priority: '0.8' },
    ];

    const seen = new Set(urls.map((u) => u.loc));
    const pushUrl = (loc, lastmod, changefreq = 'weekly', priority = '0.7') => {
      if (seen.has(loc)) return;
      seen.add(loc);
      urls.push({ loc, lastmod, changefreq, priority });
    };

    for (const p of pagesRes.rows) {
      pushUrl(`${origin}/pages/${encodeURIComponent(p.slug)}`, p.updated_at?.toISOString?.());
    }
    for (const b of branches) {
      pushUrl(`${origin}/academics/branches/${encodeURIComponent(b.slug)}`, null, 'monthly', '0.85');
    }
    for (const pub of pubRes.rows) {
      const prefix = pub.content_type === 'event' ? 'events' : 'news';
      pushUrl(`${origin}/${prefix}/${encodeURIComponent(pub.slug)}`, pub.updated_at?.toISOString?.(), 'weekly', '0.65');
    }
    for (const a of albumsRes.rows) {
      pushUrl(`${origin}/gallery/${encodeURIComponent(a.slug)}`, a.updated_at?.toISOString?.(), 'monthly', '0.6');
    }

    const entries = urls
      .map(
        (u) =>
          `  <url>\n    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`;
  }

  static async generateRobotsTxt(baseUrl = 'https://collegeportal.edu') {
    const origin = String(baseUrl).replace(/\/+$/, '');
    const res = await db.query(`SELECT robots_indexable FROM college_settings ORDER BY id ASC LIMIT 1`);
    const allow = res.rows[0]?.robots_indexable !== false;
    if (!allow) {
      return `User-agent: *\nDisallow: /\n`;
    }
    return [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /dashboard',
      'Disallow: /api/',
      'Disallow: /login',
      `Sitemap: ${origin}/api/v1/public/sitemap.xml`,
      '',
    ].join('\n');
  }

  // =========================================================================
  // 3. PROTECTED CMS ADMIN OPERATIONS (CHAIRMAN / SUPER ADMIN / PRINCIPAL)
  // =========================================================================

  static async getDashboardStats() {
    const [pagesStat, navCount, bannersCount, mediaCount, albumsCount, docsCount, enqStat, redirectsCount, logsRes] = await Promise.all([
      db.query(`SELECT status, COUNT(*)::int AS count FROM website_pages GROUP BY status`),
      db.query(`SELECT COUNT(*)::int AS count FROM website_navigation_items WHERE is_visible = TRUE`),
      db.query(`SELECT COUNT(*)::int AS count FROM website_banners WHERE status = 'published' AND is_active = TRUE`),
      db.query(`SELECT COUNT(*)::int AS count, COUNT(*) FILTER (WHERE is_published = TRUE)::int AS published FROM media_assets`),
      db.query(`SELECT COUNT(*)::int AS count FROM website_gallery_albums WHERE status = 'published'`),
      db.query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(download_count), 0)::int AS total_downloads FROM website_public_documents WHERE status = 'published'`),
      db.query(`SELECT status, COUNT(*)::int AS count FROM website_contact_enquiries GROUP BY status`),
      db.query(`SELECT COUNT(*)::int AS count FROM website_redirects WHERE is_active = TRUE`),
      db.query(`SELECT * FROM website_activity_logs ORDER BY created_at DESC LIMIT 15`),
    ]);

    const pagesByStatus = Object.fromEntries(pagesStat.rows.map((r) => [r.status, r.count]));
    const enquiriesByStatus = Object.fromEntries(enqStat.rows.map((r) => [r.status, r.count]));

    return {
      pages: {
        published: pagesByStatus.PUBLISHED || 0,
        draft: pagesByStatus.DRAFT || 0,
        submitted: pagesByStatus.SUBMITTED || 0,
        approved: pagesByStatus.APPROVED || 0,
        archived: pagesByStatus.ARCHIVED || 0,
        total: Object.values(pagesByStatus).reduce((a, b) => a + b, 0),
      },
      navigationCount: navCount.rows[0]?.count || 0,
      activeBanners: bannersCount.rows[0]?.count || 0,
      mediaTotal: mediaCount.rows[0]?.count || 0,
      mediaPublished: mediaCount.rows[0]?.published || 0,
      publishedAlbums: albumsCount.rows[0]?.count || 0,
      publishedDocuments: docsCount.rows[0]?.count || 0,
      totalDocumentDownloads: docsCount.rows[0]?.total_downloads || 0,
      enquiries: {
        new: enquiriesByStatus.new || 0,
        in_review: enquiriesByStatus.in_review || 0,
        responded: enquiriesByStatus.responded || 0,
        closed: enquiriesByStatus.closed || 0,
        total: Object.values(enquiriesByStatus).reduce((a, b) => a + b, 0),
      },
      activeRedirects: redirectsCount.rows[0]?.count || 0,
      recentActivity: logsRes.rows,
    };
  }

  static async listPages({ status, pageType, search } = {}) {
    const params = [];
    const conds = [];
    if (status && status !== 'all') {
      params.push(status);
      conds.push(`status = $${params.length}`);
    }
    if (pageType && pageType !== 'all') {
      params.push(pageType);
      conds.push(`page_type = $${params.length}`);
    }
    if (search) {
      params.push(`%${String(search).trim()}%`);
      conds.push(`(title ILIKE $${params.length} OR slug ILIKE $${params.length})`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const res = await db.query(
      `SELECT id, title, slug, page_type, template, template_key, parent_page_id, page_visibility,
              status, summary, seo_title, no_index, is_system, show_in_menu, version_number,
              published_version, has_unpublished_draft, display_order, effective_date,
              scheduled_for, publish_at, published_at, updated_at, author_name
       FROM website_pages ${where}
       ORDER BY is_system DESC, display_order ASC, updated_at DESC`,
      params
    );
    return res.rows;
  }

  static listPageTemplates() {
    return PAGE_TEMPLATES_REGISTRY;
  }

  static async getPageById(id) {
    const res = await db.query(`SELECT * FROM website_pages WHERE id = $1`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('CMS Page not found');
    const [revisionsRes, navRes] = await Promise.all([
      db.query(
        `SELECT id, version_number, title, slug, status_snapshot, change_note, created_by_name, created_at,
                template_key_snapshot, effective_date_snapshot
         FROM website_page_revisions WHERE page_id = $1 ORDER BY version_number DESC LIMIT 40`,
        [id]
      ),
      db.query(
        `SELECT id, label, url, menu_location, is_visible FROM website_navigation_items WHERE page_slug = $1 OR url = $2`,
        [res.rows[0].slug, `/${res.rows[0].slug}`]
      ),
    ]);
    return { ...res.rows[0], revisions: revisionsRes.rows, navigationPlacements: navRes.rows };
  }

  static async previewPageDraft(id) {
    const res = await db.query(`SELECT * FROM website_pages WHERE id = $1`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('CMS Page not found');
    const row = res.rows[0];
    return {
      draft: {
        ...row,
        published_snapshot: undefined,
      },
      published: row.published_snapshot || null,
    };
  }

  static async createPage(data, user, ip) {
    return withTransaction(async (client) => {
      const cleanSlug = String(data.slug).trim().toLowerCase();
      const dup = await client.query(`SELECT id FROM website_pages WHERE LOWER(slug) = $1`, [cleanSlug]);
      if (dup.rows.length > 0) {
        throw ApiError.conflict(`A CMS page with slug "${cleanSlug}" already exists.`);
      }

      const tplDef = PAGE_TEMPLATES_REGISTRY.find((t) => t.key === data.template_key);
      const rawSections =
        Array.isArray(data.sections_json) && data.sections_json.length > 0
          ? data.sections_json
          : tplDef?.starterSections || [];

      const safeHtml = sanitizeRichHtml(data.content_html || '');
      const safeSections = sanitizeBuilderSections(rawSections);
      const safeConfig = data.page_configuration ? sanitizeBuilderSections([data.page_configuration])[0] || {} : {};
      await assertReferencedMediaExist(client, safeSections, safeConfig);

      const pageRes = await client.query(
        `INSERT INTO website_pages
          (title, slug, page_type, template, template_key, parent_page_id, page_configuration, page_visibility,
           effective_date, display_order, status, summary, content_html, sections_json, seo_title, seo_description,
           seo_keywords, og_image_url, no_index, show_in_menu, author_id, author_name, created_by, updated_by, version_number)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'DRAFT', $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $20, $20, 1)
         RETURNING *`,
        [
          sanitizePlainText(data.title),
          cleanSlug,
          data.page_type || 'custom',
          data.template || 'standard',
          data.template_key || 'general_information',
          data.parent_page_id || null,
          JSON.stringify(safeConfig),
          data.page_visibility || 'public',
          data.effective_date || null,
          Number(data.display_order) || 0,
          data.summary ? sanitizePlainText(data.summary) : null,
          safeHtml,
          JSON.stringify(safeSections),
          data.seo_title ? sanitizePlainText(data.seo_title) : sanitizePlainText(data.title),
          data.seo_description ? sanitizePlainText(data.seo_description) : null,
          data.seo_keywords ? sanitizePlainText(data.seo_keywords) : null,
          data.og_image_url ? sanitizeSafeUrl(data.og_image_url) : null,
          Boolean(data.no_index),
          Boolean(data.show_in_menu),
          user.id,
          user.name || user.email || 'CMS Editor',
        ]
      );

      const page = pageRes.rows[0];
      await client.query(
        `INSERT INTO website_page_revisions
          (page_id, version_number, title, slug, status_snapshot, summary, content_html, sections_json,
           page_configuration_snapshot, template_key_snapshot, effective_date_snapshot, seo_title, seo_description,
           change_note, created_by, created_by_name)
         VALUES ($1, 1, $2, $3, 'DRAFT', $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          page.id,
          page.title,
          page.slug,
          page.summary,
          page.content_html,
          JSON.stringify(safeSections),
          JSON.stringify(safeConfig),
          page.template_key,
          page.effective_date,
          page.seo_title,
          page.seo_description,
          data.change_note || 'Initial draft created',
          user.id,
          user.name || user.email,
        ]
      );

      await logCmsActivity(client, user, {
        entityType: 'page',
        entityId: page.id,
        action: 'create_page',
        summary: `Created draft CMS page "${page.title}" (/${page.slug})`,
        ip,
      });

      return page;
    });
  }

  static async updatePage(id, data, user, ip) {
    return withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM website_pages WHERE id = $1 FOR UPDATE`, [id]);
      if (curRes.rows.length === 0) throw ApiError.notFound('CMS Page not found');
      const cur = curRes.rows[0];

      if (data.expected_version !== undefined && Number(data.expected_version) !== Number(cur.version_number)) {
        throw ApiError.conflict(
          `Concurrent edit conflict: page is on v${cur.version_number}, expected v${data.expected_version}. Please reload latest draft.`,
          'OPTIMISTIC_LOCK_CONFLICT'
        );
      }

      let nextSlug = cur.slug;
      if (data.slug && data.slug.toLowerCase() !== cur.slug) {
        nextSlug = data.slug.toLowerCase();
        const dup = await client.query(`SELECT id FROM website_pages WHERE LOWER(slug) = $1 AND id <> $2`, [nextSlug, id]);
        if (dup.rows.length > 0) throw ApiError.conflict(`Slug "${nextSlug}" is already in use.`);
      }

      const nextTitle = data.title !== undefined ? sanitizePlainText(data.title) : cur.title;
      const nextSummary = data.summary !== undefined ? (data.summary ? sanitizePlainText(data.summary) : null) : cur.summary;
      const nextHtml = data.content_html !== undefined ? sanitizeRichHtml(data.content_html || '') : cur.content_html;
      const nextSections = data.sections_json !== undefined ? sanitizeBuilderSections(data.sections_json) : cur.sections_json;
      const nextConfig =
        data.page_configuration !== undefined
          ? sanitizeBuilderSections([data.page_configuration])[0] || {}
          : cur.page_configuration || {};
      await assertReferencedMediaExist(client, nextSections, nextConfig);

      const nextSeoTitle = data.seo_title !== undefined ? (data.seo_title ? sanitizePlainText(data.seo_title) : null) : cur.seo_title;
      const nextSeoDesc = data.seo_description !== undefined ? (data.seo_description ? sanitizePlainText(data.seo_description) : null) : cur.seo_description;
      const nextTemplateKey = data.template_key || cur.template_key || 'general_information';
      const nextEffectiveDate = data.effective_date !== undefined ? (data.effective_date || null) : cur.effective_date;
      const nextVisibility = data.page_visibility || cur.page_visibility || 'public';
      const nextParentId = data.parent_page_id !== undefined ? (data.parent_page_id || null) : cur.parent_page_id;
      const nextOrder = data.display_order !== undefined ? Number(data.display_order) : cur.display_order || 0;
      const nextVersion = cur.version_number + 1;

      const isApprover = ['chairman', 'super_admin', 'principal'].includes(String(user.role || '').toLowerCase());
      const publishNow = Boolean(data.publish_now) && isApprover;

      let nextStatus = cur.status;
      let nextPublishedSnapshot = cur.published_snapshot || (cur.status === 'PUBLISHED' ? buildPagePublishedSnapshot(cur) : null);
      let nextHasUnpublishedDraft = cur.status === 'PUBLISHED' && !publishNow;
      let nextPublishedVersion = cur.published_version || cur.version_number;
      let nextPublishedAt = cur.published_at;

      if (publishNow) {
        nextStatus = 'PUBLISHED';
        nextPublishedVersion = nextVersion;
        nextPublishedAt = new Date();
        nextHasUnpublishedDraft = false;
        nextPublishedSnapshot = buildPagePublishedSnapshot({
          title: nextTitle,
          slug: nextSlug,
          page_type: data.page_type || cur.page_type,
          template: data.template || cur.template,
          template_key: nextTemplateKey,
          summary: nextSummary,
          content_html: nextHtml,
          sections_json: nextSections,
          page_configuration: nextConfig,
          seo_title: nextSeoTitle,
          seo_description: nextSeoDesc,
          seo_keywords: data.seo_keywords !== undefined ? sanitizePlainText(data.seo_keywords) : cur.seo_keywords,
          og_image_url: data.og_image_url !== undefined ? sanitizeSafeUrl(data.og_image_url) : cur.og_image_url,
          no_index: data.no_index !== undefined ? Boolean(data.no_index) : cur.no_index,
          effective_date: nextEffectiveDate,
          version_number: nextVersion,
          published_at: nextPublishedAt.toISOString(),
        });
      }

      const updRes = await client.query(
        `UPDATE website_pages
         SET title = $1, slug = $2, page_type = $3, template = $4, template_key = $5,
             parent_page_id = $6, page_configuration = $7, page_visibility = $8,
             effective_date = $9, display_order = $10, summary = $11, content_html = $12,
             sections_json = $13, seo_title = $14, seo_description = $15, seo_keywords = $16,
             og_image_url = $17, no_index = $18, show_in_menu = $19, version_number = $20,
             status = $21, published_snapshot = $22, has_unpublished_draft = $23,
             published_version = $24, published_at = $25, updated_by = $26, updated_at = CURRENT_TIMESTAMP
         WHERE id = $27
         RETURNING *`,
        [
          nextTitle,
          nextSlug,
          data.page_type || cur.page_type,
          data.template || cur.template,
          nextTemplateKey,
          nextParentId,
          JSON.stringify(nextConfig),
          nextVisibility,
          nextEffectiveDate,
          nextOrder,
          nextSummary,
          nextHtml,
          JSON.stringify(nextSections),
          nextSeoTitle,
          nextSeoDesc,
          data.seo_keywords !== undefined ? sanitizePlainText(data.seo_keywords) : cur.seo_keywords,
          data.og_image_url !== undefined ? sanitizeSafeUrl(data.og_image_url) : cur.og_image_url,
          data.no_index !== undefined ? Boolean(data.no_index) : cur.no_index,
          data.show_in_menu !== undefined ? Boolean(data.show_in_menu) : cur.show_in_menu,
          nextVersion,
          nextStatus,
          nextPublishedSnapshot ? JSON.stringify(nextPublishedSnapshot) : null,
          nextHasUnpublishedDraft,
          nextPublishedVersion,
          nextPublishedAt,
          user.id,
          id,
        ]
      );

      await client.query(
        `INSERT INTO website_page_revisions
          (page_id, version_number, title, slug, status_snapshot, summary, content_html, sections_json,
           page_configuration_snapshot, template_key_snapshot, effective_date_snapshot, seo_title, seo_description,
           change_note, created_by, created_by_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          id,
          nextVersion,
          nextTitle,
          nextSlug,
          nextStatus,
          nextSummary,
          nextHtml,
          JSON.stringify(nextSections),
          JSON.stringify(nextConfig),
          nextTemplateKey,
          nextEffectiveDate,
          nextSeoTitle,
          nextSeoDesc,
          data.change_note || (publishNow ? `Saved & published (v${nextVersion})` : `Saved draft (v${nextVersion})`),
          user.id,
          user.name || user.email,
        ]
      );

      await logCmsActivity(client, user, {
        entityType: 'page',
        entityId: id,
        action: publishNow ? 'update_and_publish_page' : 'save_page_draft',
        summary: `${publishNow ? 'Published' : 'Saved draft for'} CMS page "${nextTitle}" (v${nextVersion})`,
        ip,
      });

      if (publishNow) invalidatePublicCaches();
      return updRes.rows[0];
    });
  }

  static async duplicatePage(id, user, ip) {
    return withTransaction(async (client) => {
      const res = await client.query(`SELECT * FROM website_pages WHERE id = $1`, [id]);
      if (!res.rows[0]) throw ApiError.notFound('Source CMS Page not found');
      const src = res.rows[0];
      const baseSlug = `${src.slug}-copy`.slice(0, 140);
      let candidateSlug = baseSlug;
      for (let i = 1; i <= 25; i += 1) {
        const dup = await client.query(`SELECT id FROM website_pages WHERE LOWER(slug) = $1`, [candidateSlug]);
        if (dup.rows.length === 0) break;
        candidateSlug = `${baseSlug}-${i}`;
      }
      const created = await client.query(
        `INSERT INTO website_pages
          (title, slug, page_type, template, template_key, parent_page_id, page_configuration, page_visibility,
           effective_date, display_order, status, summary, content_html, sections_json, seo_title, seo_description,
           seo_keywords, og_image_url, no_index, show_in_menu, is_system, author_id, author_name, created_by, updated_by, version_number)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'DRAFT',$11,$12,$13,$14,$15,$16,$17,$18,FALSE,FALSE,$19,$20,$19,$19,1)
         RETURNING *`,
        [
          `${src.title} (Copy)`,
          candidateSlug,
          src.page_type,
          src.template,
          src.template_key || 'general_information',
          src.parent_page_id || null,
          JSON.stringify(src.page_configuration || {}),
          'public',
          src.effective_date || null,
          Number(src.display_order) || 0,
          src.summary,
          src.content_html,
          JSON.stringify(src.sections_json || []),
          src.seo_title,
          src.seo_description,
          src.seo_keywords,
          src.og_image_url,
          Boolean(src.no_index),
          user.id,
          user.name || user.email || 'CMS Admin',
        ]
      );
      await logCmsActivity(client, user, {
        entityType: 'page',
        entityId: created.rows[0].id,
        action: 'duplicate_page',
        summary: `Duplicated "${src.title}" -> "${created.rows[0].title}" (/${candidateSlug})`,
        ip,
      });
      return created.rows[0];
    });
  }

  static async reorderPageSections(id, orderedIds = [], user, ip) {
    const page = await this.getPageById(id);
    const sections = Array.isArray(page.sections_json) ? [...page.sections_json] : [];
    const byId = new Map(sections.map((s) => [String(s.id), s]));
    const reordered = [];
    for (const sid of orderedIds) {
      if (byId.has(String(sid))) {
        reordered.push(byId.get(String(sid)));
        byId.delete(String(sid));
      }
    }
    for (const rem of byId.values()) reordered.push(rem);
    const numbered = reordered.map((s, idx) => ({ ...s, display_order: idx + 1 }));
    return this.updatePage(
      id,
      { sections_json: numbered, save_as_draft: true, change_note: 'Reordered page sections' },
      user,
      ip
    );
  }

  static async transitionPageStatus(id, { status, scheduled_for, note }, user, ip) {
    return withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM website_pages WHERE id = $1 FOR UPDATE`, [id]);
      if (curRes.rows.length === 0) throw ApiError.notFound('CMS Page not found');
      const cur = curRes.rows[0];

      const isApprover = ['chairman', 'super_admin', 'principal'].includes(String(user.role || '').toLowerCase());
      if (['APPROVED', 'PUBLISHED', 'SCHEDULED'].includes(status) && !isApprover) {
        throw ApiError.forbidden('Only Chairman, Super Admin, or Principal can approve or publish CMS pages.');
      }

      const now = new Date();
      const publishAt = status === 'PUBLISHED' ? now : status === 'SCHEDULED' && scheduled_for ? new Date(scheduled_for) : cur.publish_at;
      const approvedBy = status === 'APPROVED' || status === 'PUBLISHED' ? user.id : cur.approved_by;
      const approvedAt = status === 'APPROVED' || status === 'PUBLISHED' ? cur.approved_at || now : cur.approved_at;
      const publishedBy = status === 'PUBLISHED' ? user.id : cur.published_by;
      const publishedAt = status === 'PUBLISHED' ? now : cur.published_at;
      const snapshot =
        status === 'PUBLISHED'
          ? buildPagePublishedSnapshot({ ...cur, published_at: now.toISOString() })
          : cur.published_snapshot;
      const nextPublishedVersion = status === 'PUBLISHED' ? cur.version_number : cur.published_version;
      const nextHasDraft = status === 'PUBLISHED' ? false : cur.has_unpublished_draft;

      const updRes = await client.query(
        `UPDATE website_pages
         SET status = $1,
             approved_by = $2,
             approved_at = $3,
             published_by = $4,
             published_at = $5,
             publish_at = $6,
             scheduled_for = $7,
             published_snapshot = $8,
             published_version = $9,
             has_unpublished_draft = $10,
             updated_by = $11,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $12
         RETURNING *`,
        [
          status,
          approvedBy,
          approvedAt,
          publishedBy,
          publishedAt,
          publishAt,
          status === 'SCHEDULED' ? publishAt : null,
          snapshot ? JSON.stringify(snapshot) : null,
          nextPublishedVersion,
          nextHasDraft,
          user.id,
          id,
        ]
      );

      await logCmsActivity(client, user, {
        entityType: 'page',
        entityId: id,
        action: 'workflow_transition',
        summary: `Changed status of "${cur.title}" from ${cur.status} to ${status}${note ? `: ${note}` : ''}`,
        ip,
      });

      invalidatePublicCaches();
      return updRes.rows[0];
    });
  }

  static async restorePageRevision(pageId, revisionId, user, ip) {
    return withTransaction(async (client) => {
      const pageRes = await client.query(`SELECT * FROM website_pages WHERE id = $1 FOR UPDATE`, [pageId]);
      if (pageRes.rows.length === 0) throw ApiError.notFound('CMS Page not found');
      const cur = pageRes.rows[0];

      const revRes = await client.query(
        `SELECT * FROM website_page_revisions WHERE id = $1 AND page_id = $2`,
        [revisionId, pageId]
      );
      if (revRes.rows.length === 0) throw ApiError.notFound('Page revision not found');
      const rev = revRes.rows[0];

      const nextVersion = cur.version_number + 1;
      const restoredConfig = rev.page_configuration_snapshot || cur.page_configuration || {};
      const restoredTplKey = rev.template_key_snapshot || cur.template_key || 'general_information';
      const restoredEffDate = rev.effective_date_snapshot !== undefined ? rev.effective_date_snapshot : cur.effective_date;
      const shouldUpdatePublished = cur.status === 'PUBLISHED';

      const snapshot = shouldUpdatePublished
        ? buildPagePublishedSnapshot({
            ...cur,
            title: rev.title,
            summary: rev.summary,
            content_html: rev.content_html,
            sections_json: rev.sections_json || [],
            page_configuration: restoredConfig,
            template_key: restoredTplKey,
            effective_date: restoredEffDate,
            seo_title: rev.seo_title,
            seo_description: rev.seo_description,
            version_number: nextVersion,
            published_at: new Date().toISOString(),
          })
        : cur.published_snapshot;

      const restored = await client.query(
        `UPDATE website_pages
         SET title = $1, summary = $2, content_html = $3, sections_json = $4,
             page_configuration = $5, template_key = $6, effective_date = $7,
             seo_title = $8, seo_description = $9, version_number = $10,
             published_snapshot = $11,
             published_version = CASE WHEN $12 THEN $10 ELSE published_version END,
             has_unpublished_draft = FALSE,
             updated_by = $13,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $14
         RETURNING *`,
        [
          rev.title,
          rev.summary,
          rev.content_html,
          JSON.stringify(rev.sections_json || []),
          JSON.stringify(restoredConfig),
          restoredTplKey,
          restoredEffDate,
          rev.seo_title,
          rev.seo_description,
          nextVersion,
          snapshot ? JSON.stringify(snapshot) : null,
          shouldUpdatePublished,
          user.id,
          pageId,
        ]
      );

      await client.query(
        `INSERT INTO website_page_revisions
          (page_id, version_number, title, slug, status_snapshot, summary, content_html, sections_json,
           page_configuration_snapshot, template_key_snapshot, effective_date_snapshot, seo_title, seo_description,
           change_note, created_by, created_by_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          pageId,
          nextVersion,
          rev.title,
          cur.slug,
          cur.status,
          rev.summary,
          rev.content_html,
          JSON.stringify(rev.sections_json || []),
          JSON.stringify(restoredConfig),
          restoredTplKey,
          restoredEffDate,
          rev.seo_title,
          rev.seo_description,
          `Restored from version v${rev.version_number}`,
          user.id,
          user.name || user.email,
        ]
      );

      await logCmsActivity(client, user, {
        entityType: 'page',
        entityId: pageId,
        action: 'restore_revision',
        summary: `Restored "${cur.title}" from v${rev.version_number} as v${nextVersion}`,
        ip,
      });

      invalidatePublicCaches();
      return restored.rows[0];
    });
  }

  static async deletePage(id, user, ip) {
    const res = await db.query(`SELECT id, title, is_system FROM website_pages WHERE id = $1`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('CMS Page not found');
    if (res.rows[0].is_system) throw ApiError.badRequest('System pages cannot be deleted; archive them instead.');
    await db.query(`DELETE FROM website_pages WHERE id = $1`, [id]);
    await logCmsActivity(db, user, { entityType: 'page', entityId: id, action: 'delete_page', summary: `Deleted custom page "${res.rows[0].title}"`, ip });
    invalidatePublicCaches();
    return { deleted: true };
  }

  // =========================================================================
  // 4. HOMEPAGE SECTIONS, NAVIGATION, BANNERS, ALBUMS, MEDIA & DOCUMENTS
  // =========================================================================

  static mergeSectionDraft(row, draftOrderMap = null) {
    const snap = row.draft_snapshot || null;
    const merged = snap ? { ...row, ...snap, has_draft: true } : { ...row, has_draft: row.status === 'DRAFT' };
    if (draftOrderMap && draftOrderMap.has(row.section_key)) {
      merged.display_order = draftOrderMap.get(row.section_key);
      merged.has_draft = true;
    }
    return merged;
  }

  static async listHomepageSections() {
    const [secRes, setRes] = await Promise.all([
      db.query(`SELECT * FROM homepage_section_settings ORDER BY display_order ASC, section_key ASC`),
      db.query(`SELECT draft_homepage_bundle FROM college_settings ORDER BY id ASC LIMIT 1`),
    ]);
    const orderedKeys = setRes.rows[0]?.draft_homepage_bundle?.orderedKeys;
    const orderMap = Array.isArray(orderedKeys)
      ? new Map(orderedKeys.map((k, idx) => [k, idx + 1]))
      : null;

    return secRes.rows
      .map((r) => this.mergeSectionDraft(r, orderMap))
      .sort((a, b) => (a.display_order || 999) - (b.display_order || 999));
  }

  static async createHomepageSection(payload, user, ip) {
    const key = String(payload.section_key || '').trim().toLowerCase();
    const existing = await db.query(`SELECT id FROM homepage_section_settings WHERE section_key = $1`, [key]);
    if (existing.rows.length > 0) throw ApiError.conflict(`A section with key "${key}" already exists.`);

    const maxRes = await db.query(`SELECT COALESCE(MAX(display_order), 0) AS m FROM homepage_section_settings`);
    const nextOrder = payload.display_order || Number(maxRes.rows[0].m) + 1;
    const rawConfig = payload.section_config || {};
    if (Array.isArray(rawConfig.blocks)) {
      rawConfig.blocks = HomepageExpansionService.validateCustomBlocks(rawConfig.blocks);
    }
    await HomepageExpansionService.validateMediaReferencesInConfig(db, rawConfig);
    const cleanConfig = sanitizeBuilderSections([rawConfig])[0] || {};
    const cleanStyle = sanitizeBuilderSections([payload.style_config || {}])[0] || {};
    const saveAsDraft = payload.save_as_draft !== false;

    const res = await db.query(
      `INSERT INTO homepage_section_settings
       (section_key, section_type, display_name, is_visible, display_order, heading, subheading, max_items, layout_style, section_config, style_config, status, updated_by, updated_by_name)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        key,
        payload.section_type || 'custom',
        sanitizePlainText(payload.display_name),
        payload.is_visible !== false,
        nextOrder,
        payload.heading !== undefined ? sanitizePlainText(payload.heading) : null,
        payload.subheading !== undefined ? sanitizePlainText(payload.subheading) : null,
        parseInt(payload.max_items || 4, 10),
        payload.layout_style || 'grid',
        JSON.stringify(cleanConfig),
        JSON.stringify(cleanStyle),
        saveAsDraft ? 'DRAFT' : 'PUBLISHED',
        user.id,
        user.name || user.email,
      ]
    );

    await HomepageExpansionService.syncNormalizedSectionRecords(db, res.rows[0], null, user, 'Section created');

    if (saveAsDraft) {
      await db.query(`UPDATE college_settings SET homepage_draft_status = 'DRAFT' WHERE id = (SELECT id FROM college_settings ORDER BY id ASC LIMIT 1)`);
    }

    await recordContentRevision(db, {
      entityType: 'section',
      entityId: key,
      previousContent: null,
      newContent: res.rows[0],
      summary: `Created homepage section "${res.rows[0].display_name}" (${saveAsDraft ? 'Draft' : 'Published'})`,
      user,
    });
    await logCmsActivity(db, user, { entityType: 'homepage', entityId: key, action: 'create_section', summary: `Created homepage section "${key}"`, ip });
    if (!saveAsDraft) invalidatePublicCaches();
    return res.rows[0];
  }

  static async duplicateHomepageSection(sectionKey, user, ip) {
    const srcRes = await db.query(`SELECT * FROM homepage_section_settings WHERE section_key = $1`, [sectionKey]);
    if (srcRes.rows.length === 0) throw ApiError.notFound('Source homepage section not found');
    const src = this.mergeSectionDraft(srcRes.rows[0]);
    const copyKey = `${sectionKey}-copy-${Date.now().toString(36)}`.slice(0, 80);

    return this.createHomepageSection(
      {
        section_key: copyKey,
        section_type: src.section_type || src.section_key || 'custom',
        display_name: `${src.display_name} (Copy)`,
        is_visible: src.is_visible,
        display_order: (src.display_order || 1) + 1,
        heading: src.heading,
        subheading: src.subheading,
        max_items: src.max_items || 4,
        layout_style: src.layout_style || 'grid',
        section_config: src.section_config || {},
        style_config: src.style_config || {},
        save_as_draft: true,
      },
      user,
      ip
    );
  }

  static async deleteHomepageSection(sectionKey, user, ip) {
    if (sectionKey === 'hero') {
      throw ApiError.badRequest('Core Hero section cannot be deleted; hide it instead if needed.');
    }
    const curRes = await db.query(`SELECT * FROM homepage_section_settings WHERE section_key = $1`, [sectionKey]);
    if (curRes.rows.length === 0) throw ApiError.notFound('Homepage section not found');
    const prev = curRes.rows[0];

    await db.query(`DELETE FROM homepage_section_settings WHERE section_key = $1`, [sectionKey]);
    await recordContentRevision(db, {
      entityType: 'section',
      entityId: sectionKey,
      previousContent: prev,
      newContent: null,
      summary: `Deleted homepage section "${prev.display_name}"`,
      user,
    });
    await logCmsActivity(db, user, { entityType: 'homepage', entityId: sectionKey, action: 'delete_section', summary: `Deleted homepage section "${sectionKey}"`, ip });
    invalidatePublicCaches();
    return { deleted: true, section_key: sectionKey };
  }

  static async updateHomepageSection(sectionKey, payload, user, ip) {
    const curRes = await db.query(`SELECT * FROM homepage_section_settings WHERE section_key = $1`, [sectionKey]);
    if (curRes.rows.length === 0) throw ApiError.notFound('Homepage section not found');
    const current = curRes.rows[0];

    if (payload.expected_version !== undefined && payload.expected_version !== null) {
      const setVer = (await db.query(`SELECT homepage_version FROM college_settings ORDER BY id ASC LIMIT 1`)).rows[0]?.homepage_version || 1;
      if (Number(payload.expected_version) !== Number(setVer)) {
        throw ApiError.conflict(
          `Another administrator published a newer homepage version (v${setVer}). Please reload before saving section "${sectionKey}".`,
          'CONCURRENT_MODIFICATION_CONFLICT'
        );
      }
    }
    if (payload.expected_draft_updated_at && current.updated_at) {
      const expectedMs = new Date(payload.expected_draft_updated_at).getTime();
      const actualMs = new Date(current.updated_at).getTime();
      if (Number.isFinite(expectedMs) && actualMs > expectedMs + 1000) {
        throw ApiError.conflict(
          `Section "${sectionKey}" was modified by another administrator since you opened it. Please refresh to merge changes.`,
          'CONCURRENT_MODIFICATION_CONFLICT'
        );
      }
    }

    let cleanConfig;
    if (payload.section_config !== undefined && payload.section_config !== null) {
      const candidate = { ...payload.section_config };
      if (Array.isArray(candidate.blocks)) {
        candidate.blocks = HomepageExpansionService.validateCustomBlocks(candidate.blocks);
      }
      await HomepageExpansionService.validateMediaReferencesInConfig(db, candidate);
      cleanConfig = sanitizeBuilderSections([candidate])[0];
    }
    const cleanStyle =
      payload.style_config !== undefined && payload.style_config !== null
        ? sanitizeBuilderSections([payload.style_config])[0]
        : undefined;

    if (payload.save_as_draft) {
      const mergedDraft = {
        ...(current.draft_snapshot || {}),
        ...(payload.display_name !== undefined ? { display_name: sanitizePlainText(payload.display_name) } : {}),
        ...(payload.section_type !== undefined ? { section_type: payload.section_type } : {}),
        ...(payload.is_visible !== undefined ? { is_visible: Boolean(payload.is_visible) } : {}),
        ...(payload.display_order !== undefined ? { display_order: parseInt(payload.display_order, 10) } : {}),
        ...(payload.heading !== undefined ? { heading: sanitizePlainText(payload.heading) } : {}),
        ...(payload.subheading !== undefined ? { subheading: sanitizePlainText(payload.subheading) } : {}),
        ...(payload.max_items !== undefined ? { max_items: parseInt(payload.max_items, 10) } : {}),
        ...(payload.layout_style !== undefined ? { layout_style: payload.layout_style } : {}),
        ...(cleanConfig !== undefined ? { section_config: cleanConfig } : {}),
        ...(cleanStyle !== undefined ? { style_config: cleanStyle } : {}),
      };

      const res = await db.query(
        `UPDATE homepage_section_settings
         SET draft_snapshot = $1,
             updated_by = $2,
             updated_by_name = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE section_key = $4
         RETURNING *`,
        [JSON.stringify(mergedDraft), user.id, user.name || user.email, sectionKey]
      );
      await db.query(`UPDATE college_settings SET homepage_draft_status = 'DRAFT' WHERE id = (SELECT id FROM college_settings ORDER BY id ASC LIMIT 1)`);
      await recordContentRevision(db, {
        entityType: 'section',
        entityId: sectionKey,
        previousContent: this.mergeSectionDraft(current),
        newContent: this.mergeSectionDraft(res.rows[0]),
        summary: payload.change_note || `Saved draft edits for section "${sectionKey}"`,
        user,
      });
      await HomepageExpansionService.syncNormalizedSectionRecords(db, this.mergeSectionDraft(res.rows[0]), this.mergeSectionDraft(current), user, payload.change_note);
      await logCmsActivity(db, user, { entityType: 'homepage', entityId: sectionKey, action: 'save_section_draft', summary: `Saved draft changes for "${sectionKey}"`, ip });
      return this.mergeSectionDraft(res.rows[0]);
    }

    const res = await db.query(
      `UPDATE homepage_section_settings
       SET display_name = COALESCE($1, display_name),
           section_type = COALESCE($2, section_type),
           is_visible = COALESCE($3, is_visible),
           display_order = COALESCE($4, display_order),
           heading = COALESCE($5, heading),
           subheading = COALESCE($6, subheading),
           max_items = COALESCE($7, max_items),
           layout_style = COALESCE($8, layout_style),
           section_config = COALESCE($9, section_config),
           style_config = COALESCE($10, style_config),
           draft_snapshot = NULL,
           status = 'PUBLISHED',
           updated_by = $11,
           updated_by_name = $12,
           updated_at = CURRENT_TIMESTAMP
       WHERE section_key = $13
       RETURNING *`,
      [
        payload.display_name ? sanitizePlainText(payload.display_name) : null,
        payload.section_type || null,
        payload.is_visible !== undefined ? Boolean(payload.is_visible) : null,
        payload.display_order !== undefined ? parseInt(payload.display_order, 10) : null,
        payload.heading !== undefined ? sanitizePlainText(payload.heading) : null,
        payload.subheading !== undefined ? sanitizePlainText(payload.subheading) : null,
        payload.max_items !== undefined ? parseInt(payload.max_items, 10) : null,
        payload.layout_style || null,
        cleanConfig ? JSON.stringify(cleanConfig) : null,
        cleanStyle ? JSON.stringify(cleanStyle) : null,
        user.id,
        user.name || user.email,
        sectionKey,
      ]
    );
    await recordContentRevision(db, {
      entityType: 'section',
      entityId: sectionKey,
      previousContent: current,
      newContent: res.rows[0],
      summary: payload.change_note || `Published live updates to section "${sectionKey}"`,
      user,
    });
    await HomepageExpansionService.syncNormalizedSectionRecords(db, res.rows[0], current, user, payload.change_note);
    await logCmsActivity(db, user, { entityType: 'homepage', entityId: sectionKey, action: 'update_section', summary: `Updated homepage section "${sectionKey}"`, ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  static async reorderHomepageSections(orderedKeys, user, ip, saveAsDraft = false) {
    if (saveAsDraft) {
      const curSet = (await db.query(`SELECT id, draft_homepage_bundle FROM college_settings ORDER BY id ASC LIMIT 1`)).rows[0];
      const nextBundle = { ...(curSet?.draft_homepage_bundle || {}), orderedKeys };
      await db.query(
        `UPDATE college_settings SET draft_homepage_bundle = $1, homepage_draft_status = 'DRAFT', updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [JSON.stringify(nextBundle), curSet.id]
      );
      await logCmsActivity(db, user, { entityType: 'homepage', entityId: 'reorder', action: 'reorder_sections_draft', summary: 'Saved draft section order', ip });
      return this.listHomepageSections();
    }

    const updated = await withTransaction(async (client) => {
      const existing = await client.query(`SELECT section_key FROM homepage_section_settings ORDER BY display_order ASC, section_key ASC`);
      const allKeys = existing.rows.map((r) => r.section_key);
      const validSet = new Set(allKeys);
      const normalized = [];
      for (const k of orderedKeys) {
        if (validSet.has(k) && !normalized.includes(k)) normalized.push(k);
      }
      for (const k of allKeys) {
        if (!normalized.includes(k)) normalized.push(k);
      }

      for (let idx = 0; idx < normalized.length; idx++) {
        await client.query(
          `UPDATE homepage_section_settings SET display_order = $1, updated_by = $2, updated_by_name = $3, updated_at = CURRENT_TIMESTAMP WHERE section_key = $4`,
          [idx + 1, user.id, user.name || user.email, normalized[idx]]
        );
      }

      await logCmsActivity(client, user, {
        entityType: 'homepage',
        entityId: 'reorder',
        action: 'reorder_sections',
        summary: `Reordered ${normalized.length} homepage sections`,
        ip,
      });

      const out = await client.query(`SELECT * FROM homepage_section_settings ORDER BY display_order ASC, section_key ASC`);
      return out.rows;
    });
    invalidatePublicCaches();
    return updated;
  }

  // =========================================================================
  // HOMEPAGE CONFIGURATION DRAFT, PREVIEW, PUBLISH & VERSION RESTORE
  // =========================================================================

  static async getHomepageDraft() {
    const [setRes, secRes] = await Promise.all([
      db.query(`SELECT * FROM college_settings ORDER BY id ASC LIMIT 1`),
      db.query(`SELECT * FROM homepage_section_settings ORDER BY display_order ASC, section_key ASC`),
    ]);
    const s = setRes.rows[0] || {};
    const draftBundle = s.draft_homepage_bundle || {};
    const orderedKeys = Array.isArray(draftBundle.orderedKeys) ? draftBundle.orderedKeys : null;
    const orderMap = orderedKeys ? new Map(orderedKeys.map((k, idx) => [k, idx + 1])) : null;
    const mergedSections = secRes.rows
      .map((r) => this.mergeSectionDraft(r, orderMap))
      .sort((a, b) => (a.display_order || 999) - (b.display_order || 999));

    const effectiveSettings = {
      ...s,
      ...(draftBundle.settings || {}),
      appearance_config: { ...(s.appearance_config || {}), ...(draftBundle.appearance_config || {}) },
      footer_config: { ...(s.footer_config || {}), ...(draftBundle.footer_config || {}) },
    };

    const hasDraft =
      s.homepage_draft_status === 'DRAFT' ||
      Boolean(s.draft_homepage_bundle && Object.keys(s.draft_homepage_bundle).length > 0) ||
      mergedSections.some((sec) => sec.has_draft);

    return {
      hasDraft,
      homepageVersion: s.homepage_version || 1,
      draftUpdatedAt: s.updated_at || null,
      draftStatus: hasDraft ? 'DRAFT' : (s.homepage_draft_status || 'CLEAN'),
      scheduledAt: s.homepage_scheduled_at || null,
      settings: effectiveSettings,
      sections: mergedSections,
    };
  }

  static async getHomepagePreview() {
    const [publicBoot, draftState] = await Promise.all([this.getPublicBootstrap(), this.getHomepageDraft()]);
    const visibleDraftSections = (draftState.sections || []).filter((sec) => sec.is_visible !== false);
    return {
      ...publicBoot,
      isPreview: true,
      hasDraft: draftState.hasDraft,
      homepageVersion: draftState.homepageVersion,
      settings: formatBootstrapSettings(draftState.settings),
      sections: visibleDraftSections,
    };
  }

  static async saveHomepageDraft(payload, user, ip) {
    const curRes = await db.query(`SELECT id, draft_homepage_bundle, homepage_version, updated_at FROM college_settings ORDER BY id ASC LIMIT 1`);
    if (curRes.rows.length === 0) throw ApiError.notFound('College settings missing');
    const c = curRes.rows[0];
    if (payload.expected_version !== undefined && payload.expected_version !== null && Number(payload.expected_version) !== Number(c.homepage_version || 1)) {
      throw ApiError.conflict(
        `Homepage version changed to v${c.homepage_version}. Reload the editor before saving your draft.`,
        'CONCURRENT_MODIFICATION_CONFLICT'
      );
    }
    if (payload.expected_draft_updated_at && c.updated_at) {
      const expectedMs = new Date(payload.expected_draft_updated_at).getTime();
      const actualMs = new Date(c.updated_at).getTime();
      if (Number.isFinite(expectedMs) && actualMs > expectedMs + 1000) {
        throw ApiError.conflict(
          'Another administrator saved newer draft changes. Reload before overwriting.',
          'CONCURRENT_MODIFICATION_CONFLICT'
        );
      }
    }
    const prevBundle = c.draft_homepage_bundle || {};
    const sanitized = sanitizeBuilderSections([payload])[0] || {};
    const nextBundle = {
      ...prevBundle,
      settings: { ...(prevBundle.settings || {}), ...(sanitized.settings || {}) },
      appearance_config: { ...(prevBundle.appearance_config || {}), ...(sanitized.appearance_config || {}) },
      footer_config: { ...(prevBundle.footer_config || {}), ...(sanitized.footer_config || {}) },
      ...(Array.isArray(sanitized.orderedKeys) ? { orderedKeys: sanitized.orderedKeys } : {}),
    };

    await db.query(
      `UPDATE college_settings SET draft_homepage_bundle = $1, homepage_draft_status = 'DRAFT', updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [JSON.stringify(nextBundle), c.id]
    );
    await recordContentRevision(db, {
      entityType: 'homepage_config',
      entityId: String(c.id),
      previousContent: prevBundle,
      newContent: nextBundle,
      versionNumber: c.homepage_version || 1,
      summary: sanitized.change_note || 'Saved homepage draft changes',
      user,
    });
    await logCmsActivity(db, user, { entityType: 'homepage', entityId: 'draft', action: 'save_draft', summary: 'Saved homepage configuration draft', ip });
    return this.getHomepageDraft();
  }

  static async publishHomepage({ change_note = 'Published homepage update', scheduled_at = null, expected_version = null } = {}, user, ip) {
    const isScheduledFuture = scheduled_at && new Date(scheduled_at).getTime() > Date.now() + 5000;
    const draftState = await this.getHomepageDraft();
    if (expected_version !== undefined && expected_version !== null && Number(expected_version) !== Number(draftState.homepageVersion || 1)) {
      throw ApiError.conflict(
        `Homepage already updated to v${draftState.homepageVersion} by another administrator. Refresh draft preview before publishing.`,
        'CONCURRENT_MODIFICATION_CONFLICT'
      );
    }

    const published = await withTransaction(async (client) => {
      const s = draftState.settings;
      const maxVerRow = (await client.query(`SELECT COALESCE(MAX(version_number), 0)::int AS max_v FROM website_homepage_configurations`)).rows[0];
      const nextVersion = Math.max(Number(s.homepage_version) || 1, Number(maxVerRow?.max_v || 0)) + 1;

      if (isScheduledFuture) {
        await client.query(
          `INSERT INTO website_homepage_configurations
           (name, status, version_number, is_active, sections_snapshot, theme_snapshot, settings_snapshot, footer_snapshot, change_note, created_by, created_by_name, scheduled_at)
           VALUES ($1, 'SCHEDULED', $2, FALSE, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            `Homepage v${nextVersion} (Scheduled)`,
            nextVersion,
            JSON.stringify(draftState.sections),
            JSON.stringify(s.appearance_config || {}),
            JSON.stringify({ ...s, draft_homepage_bundle: undefined }),
            JSON.stringify(s.footer_config || {}),
            sanitizePlainText(change_note),
            user.id,
            user.name || user.email,
            scheduled_at,
          ]
        );
        await client.query(
          `UPDATE college_settings SET homepage_draft_status = 'SCHEDULED', homepage_scheduled_at = $1 WHERE id = $2`,
          [scheduled_at, s.id]
        );
        return { scheduled: true, version_number: nextVersion, scheduled_at };
      }

      // 1. Promote each section draft_snapshot + orderedKeys into live columns
      for (let i = 0; i < draftState.sections.length; i++) {
        const sec = draftState.sections[i];
        await client.query(
          `UPDATE homepage_section_settings
           SET display_name = $1,
               section_type = $2,
               is_visible = $3,
               display_order = $4,
               heading = $5,
               subheading = $6,
               max_items = $7,
               layout_style = $8,
               section_config = $9,
               style_config = $10,
               draft_snapshot = NULL,
               status = 'PUBLISHED',
               updated_by = $11,
               updated_by_name = $12,
               updated_at = CURRENT_TIMESTAMP
           WHERE section_key = $13`,
          [
            sec.display_name,
            sec.section_type || sec.section_key || 'custom',
            sec.is_visible !== false,
            i + 1,
            sec.heading || null,
            sec.subheading || null,
            Number(sec.max_items) || 4,
            sec.layout_style || 'grid',
            JSON.stringify(sec.section_config || {}),
            JSON.stringify(sec.style_config || {}),
            user?.id || null,
            user?.name || user?.email || 'Chairman CMS',
            sec.section_key,
          ]
        );
      }

      // 2. Promote draft_homepage_bundle settings / appearance / footer into live college_settings
      const appCfg = s.appearance_config || {};
      const footCfg = s.footer_config || {};
      await client.query(
        `UPDATE college_settings
         SET college_name = COALESCE($1, college_name),
             short_name = COALESCE($2, short_name),
             tagline = COALESCE($3, tagline),
             estd_year = COALESCE($4, estd_year),
             accreditation_text = COALESCE($5, accreditation_text),
             email = COALESCE($6, email),
             phone = COALESCE($7, phone),
             admission_phone = COALESCE($8, admission_phone),
             admission_email = COALESCE($9, admission_email),
             office_hours = COALESCE($10, office_hours),
             address = COALESCE($11, address),
             campus_map_embed_url = COALESCE($12, campus_map_embed_url),
             hero_title = COALESCE($13, hero_title),
             hero_subtitle = COALESCE($14, hero_subtitle),
             hero_cta_text = COALESCE($15, hero_cta_text),
             hero_image_url = COALESCE($16, hero_image_url),
             hero_video_url = COALESCE($17, hero_video_url),
             about_text = COALESCE($18, about_text),
             vision_text = COALESCE($19, vision_text),
             mission_text = COALESCE($20, mission_text),
             chairman_name = COALESCE($21, chairman_name),
             chairman_message = COALESCE($22, chairman_message),
             principal_name = COALESCE($23, principal_name),
             principal_message = COALESCE($24, principal_message),
             admissions_open = COALESCE($25, admissions_open),
             show_toppers_on_homepage = COALESCE($26, show_toppers_on_homepage),
             quick_stats = COALESCE($27, quick_stats),
             facilities_showcase = COALESCE($28, facilities_showcase),
             admissions_banner_config = COALESCE($29, admissions_banner_config),
             footer_columns = COALESCE($30, footer_columns),
             footer_text = COALESCE($31, footer_text),
             social_links = COALESCE($32, social_links),
             appearance_config = $33,
             footer_config = $34,
             primary_color = COALESCE($35, primary_color),
             secondary_color = COALESCE($36, secondary_color),
             accent_color = COALESCE($37, accent_color),
             font_family = COALESCE($38, font_family),
             draft_homepage_bundle = NULL,
             homepage_version = $39,
             homepage_draft_status = 'CLEAN',
             homepage_scheduled_at = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $40`,
        [
          s.college_name || null,
          s.short_name || null,
          s.tagline || null,
          s.estd_year || null,
          s.accreditation_text || null,
          s.email || null,
          s.phone || null,
          s.admission_phone || null,
          s.admission_email || null,
          s.office_hours || null,
          s.address || null,
          s.campus_map_embed_url || null,
          s.hero_title || null,
          s.hero_subtitle || null,
          s.hero_cta_text || null,
          s.hero_image_url || null,
          s.hero_video_url || null,
          s.about_text || null,
          s.vision_text || null,
          s.mission_text || null,
          s.chairman_name || null,
          s.chairman_message || null,
          s.principal_name || null,
          s.principal_message || null,
          s.admissions_open !== undefined ? Boolean(s.admissions_open) : null,
          s.show_toppers_on_homepage !== undefined ? Boolean(s.show_toppers_on_homepage) : null,
          s.quick_stats ? JSON.stringify(s.quick_stats) : null,
          s.facilities_showcase ? JSON.stringify(s.facilities_showcase) : null,
          s.admissions_banner_config ? JSON.stringify(s.admissions_banner_config) : null,
          s.footer_columns ? JSON.stringify(s.footer_columns) : null,
          s.footer_text || null,
          s.social_links ? JSON.stringify(s.social_links) : null,
          JSON.stringify(appCfg),
          JSON.stringify(footCfg),
          appCfg.primaryColor || null,
          appCfg.secondaryColor || null,
          appCfg.accentColor || null,
          appCfg.bodyFont || null,
          nextVersion,
          s.id,
        ]
      );

      // 3. Record immutable snapshot in website_homepage_configurations
      await client.query(`UPDATE website_homepage_configurations SET is_active = FALSE WHERE status = 'PUBLISHED'`);
      const verRes = await client.query(
        `INSERT INTO website_homepage_configurations
         (name, status, version_number, is_active, sections_snapshot, theme_snapshot, settings_snapshot, footer_snapshot, change_note, created_by, created_by_name, published_by, published_by_name, published_at)
         VALUES ($1, 'PUBLISHED', $2, TRUE, $3, $4, $5, $6, $7, $8, $9, $8, $9, CURRENT_TIMESTAMP)
         RETURNING *`,
        [
          `Published Homepage v${nextVersion}`,
          nextVersion,
          JSON.stringify(draftState.sections.map((sec, idx) => ({ ...sec, display_order: idx + 1, draft_snapshot: null, status: 'PUBLISHED' }))),
          JSON.stringify(appCfg),
          JSON.stringify({ ...s, draft_homepage_bundle: undefined, homepage_version: nextVersion }),
          JSON.stringify(footCfg),
          sanitizePlainText(change_note),
          user?.id || null,
          user?.name || user?.email || 'Chairman CMS',
        ]
      );

      await recordContentRevision(client, {
        entityType: 'homepage_config',
        entityId: verRes.rows[0].id,
        previousContent: null,
        newContent: { version_number: nextVersion, change_note },
        versionNumber: nextVersion,
        summary: change_note,
        user,
      });

      await client.query(`
        UPDATE website_media_usage
        SET is_published = TRUE,
            entity_type = CASE WHEN entity_type = 'homepage_draft' THEN 'homepage_section' ELSE entity_type END,
            updated_at = CURRENT_TIMESTAMP
        WHERE entity_type IN ('homepage_draft', 'homepage_section', 'footer') AND is_published = FALSE
      `).catch(() => {});

      await logCmsActivity(client, user, {
        entityType: 'homepage',
        entityId: verRes.rows[0].id,
        action: 'publish_homepage',
        summary: `Published Homepage Configuration v${nextVersion}: ${change_note}`,
        ip,
      });

      return verRes.rows[0];
    });

    invalidatePublicCaches();
    return published;
  }

  static async discardHomepageDraft(user, ip) {
    await withTransaction(async (client) => {
      await client.query(`DELETE FROM website_media_usage WHERE entity_type = 'homepage_draft' AND is_published = FALSE`).catch(() => {});
      await client.query(`UPDATE homepage_section_settings SET draft_snapshot = NULL WHERE draft_snapshot IS NOT NULL`);
      await client.query(`DELETE FROM homepage_section_settings WHERE status = 'DRAFT'`);
      await client.query(`UPDATE college_settings SET draft_homepage_bundle = NULL, homepage_draft_status = 'CLEAN', homepage_scheduled_at = NULL`);
      await logCmsActivity(client, user, { entityType: 'homepage', entityId: 'draft', action: 'discard_draft', summary: 'Discarded unpublished homepage draft changes', ip });
    });
    return this.getHomepageDraft();
  }

  static async listHomepageVersions() {
    const res = await db.query(
      `SELECT id, name, status, version_number, is_active, change_note, created_by_name, published_by_name, published_at, scheduled_at, created_at
       FROM website_homepage_configurations
       ORDER BY version_number DESC, created_at DESC
       LIMIT 50`
    );
    return res.rows;
  }

  static async restoreHomepageVersion(versionId, { publishNow = false } = {}, user, ip) {
    const verRes = await db.query(`SELECT * FROM website_homepage_configurations WHERE id = $1`, [versionId]);
    if (verRes.rows.length === 0) throw ApiError.notFound('Homepage version snapshot not found');
    const ver = verRes.rows[0];

    const restoredSections = Array.isArray(ver.sections_snapshot) ? ver.sections_snapshot : [];
    const curSet = (await db.query(`SELECT id, homepage_version FROM college_settings ORDER BY id ASC LIMIT 1`)).rows[0];

    await withTransaction(async (client) => {
      // Clear current draft state cleanly and apply snapshot into draft (or live if publishNow)
      for (const sec of restoredSections) {
        const exists = await client.query(`SELECT id FROM homepage_section_settings WHERE section_key = $1`, [sec.section_key]);
        if (exists.rows.length > 0) {
          await client.query(
            `UPDATE homepage_section_settings SET draft_snapshot = $1 WHERE section_key = $2`,
            [
              JSON.stringify({
                display_name: sec.display_name,
                section_type: sec.section_type || sec.section_key,
                is_visible: sec.is_visible !== false,
                display_order: sec.display_order || 1,
                heading: sec.heading || null,
                subheading: sec.subheading || null,
                max_items: sec.max_items || 4,
                layout_style: sec.layout_style || 'grid',
                section_config: sec.section_config || {},
                style_config: sec.style_config || {},
              }),
              sec.section_key,
            ]
          );
        }
      }

      const snapSettings = ver.settings_snapshot || {};
      const draftBundle = {
        orderedKeys: restoredSections.map((s) => s.section_key),
        appearance_config: ver.theme_snapshot || snapSettings.appearance_config || {},
        footer_config: ver.footer_snapshot || snapSettings.footer_config || {},
        settings: snapSettings,
      };
      await client.query(
        `UPDATE college_settings SET draft_homepage_bundle = $1, homepage_draft_status = 'DRAFT' WHERE id = $2`,
        [JSON.stringify(draftBundle), curSet.id]
      );
      await logCmsActivity(client, user, {
        entityType: 'homepage',
        entityId: versionId,
        action: 'restore_version',
        summary: `Restored homepage configuration v${ver.version_number} into draft`,
        ip,
      });
    });

    if (publishNow) {
      return this.publishHomepage({ change_note: `Restored and published Homepage v${ver.version_number}` }, user, ip);
    }
    return this.getHomepageDraft();
  }

  static async listHomepageRevisions(limit = 100) {
    const res = await db.query(
      `SELECT * FROM website_content_revisions ORDER BY changed_at DESC LIMIT $1`,
      [Math.min(200, parseInt(limit, 10) || 100)]
    );
    return res.rows;
  }

  static async reorderNavigationItems(orderedIds, user, ip) {
    await withTransaction(async (client) => {
      for (let i = 0; i < orderedIds.length; i++) {
        await client.query(
          `UPDATE website_navigation_items SET display_order = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
          [i + 1, orderedIds[i]]
        );
      }
      await logCmsActivity(client, user, { entityType: 'navigation', entityId: 'reorder', action: 'reorder_navigation', summary: `Reordered ${orderedIds.length} navigation links`, ip });
    });
    invalidatePublicCaches();
    return this.listNavigationItems();
  }

  static async listNavigationItems() {
    const res = await db.query(`SELECT * FROM website_navigation_items ORDER BY menu_location ASC, display_order ASC, created_at ASC`);
    return res.rows;
  }

  static async createNavigationItem(data, user, ip) {
    const res = await db.query(
      `INSERT INTO website_navigation_items (menu_location, parent_id, label, url, page_slug, description, target, destination_type, badge_text, display_order, is_visible, is_cta, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        data.menu_location || 'header',
        data.parent_id || null,
        sanitizePlainText(data.label),
        sanitizeSafeUrl(data.url),
        data.page_slug || null,
        data.description ? sanitizePlainText(data.description) : null,
        data.target || '_self',
        data.destination_type || (String(data.url || '').startsWith('http') ? 'external' : String(data.url || '').startsWith('#') ? 'anchor' : 'internal'),
        data.badge_text ? sanitizePlainText(data.badge_text) : null,
        data.display_order || 0,
        data.is_visible !== false,
        Boolean(data.is_cta),
        user.id,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'navigation', entityId: res.rows[0].id, action: 'create_nav_item', summary: `Added navigation link "${res.rows[0].label}"`, ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  static async updateNavigationItem(id, data, user, ip) {
    const cur = await db.query(`SELECT * FROM website_navigation_items WHERE id = $1`, [id]);
    if (cur.rows.length === 0) throw ApiError.notFound('Navigation item not found');
    const c = cur.rows[0];
    const res = await db.query(
      `UPDATE website_navigation_items
       SET label = $1, url = $2, page_slug = $3, description = $4, target = $5, destination_type = $6,
           badge_text = $7, display_order = $8, is_visible = $9, is_cta = $10,
           parent_id = $11, updated_at = CURRENT_TIMESTAMP
       WHERE id = $12
       RETURNING *`,
      [
        data.label ? sanitizePlainText(data.label) : c.label,
        data.url ? sanitizeSafeUrl(data.url) : c.url,
        data.page_slug !== undefined ? data.page_slug : c.page_slug,
        data.description !== undefined ? sanitizePlainText(data.description) : c.description,
        data.target || c.target,
        data.destination_type || c.destination_type || 'internal',
        data.badge_text !== undefined ? data.badge_text : c.badge_text,
        data.display_order !== undefined ? data.display_order : c.display_order,
        data.is_visible !== undefined ? Boolean(data.is_visible) : c.is_visible,
        data.is_cta !== undefined ? Boolean(data.is_cta) : c.is_cta,
        data.parent_id !== undefined ? data.parent_id : c.parent_id,
        id,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'navigation', entityId: id, action: 'update_nav_item', summary: `Updated navigation link "${res.rows[0].label}"`, ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  static async deleteNavigationItem(id, user, ip) {
    const res = await db.query(`DELETE FROM website_navigation_items WHERE id = $1 RETURNING label`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('Navigation item not found');
    await logCmsActivity(db, user, { entityType: 'navigation', entityId: id, action: 'delete_nav_item', summary: `Removed navigation link "${res.rows[0].label}"`, ip });
    invalidatePublicCaches();
    return { deleted: true };
  }

  static async listBanners() {
    const res = await db.query(`SELECT * FROM website_banners ORDER BY placement ASC, display_order ASC, created_at DESC`);
    return res.rows;
  }

  static async createBanner(data, user, ip) {
    const res = await db.query(
      `INSERT INTO website_banners
        (title, subtitle, badge_text, image_url, mobile_image_url, cta_text, cta_url, secondary_cta_text, secondary_cta_url, placement, status, starts_at, ends_at, display_order, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       RETURNING *`,
      [
        sanitizePlainText(data.title),
        data.subtitle ? sanitizePlainText(data.subtitle) : null,
        data.badge_text ? sanitizePlainText(data.badge_text) : null,
        data.image_url ? sanitizeSafeUrl(data.image_url) : null,
        data.mobile_image_url ? sanitizeSafeUrl(data.mobile_image_url) : null,
        data.cta_text ? sanitizePlainText(data.cta_text) : null,
        data.cta_url ? sanitizeSafeUrl(data.cta_url) : null,
        data.secondary_cta_text ? sanitizePlainText(data.secondary_cta_text) : null,
        data.secondary_cta_url ? sanitizeSafeUrl(data.secondary_cta_url) : null,
        data.placement || 'hero',
        data.status || 'published',
        data.starts_at || null,
        data.ends_at || null,
        data.display_order || 0,
        data.is_active !== false,
        user.id,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'banner', entityId: res.rows[0].id, action: 'create_banner', summary: `Created banner "${res.rows[0].title}"`, ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  static async updateBanner(id, data, user, ip) {
    const cur = await db.query(`SELECT * FROM website_banners WHERE id = $1`, [id]);
    if (cur.rows.length === 0) throw ApiError.notFound('Banner not found');
    const c = cur.rows[0];
    const res = await db.query(
      `UPDATE website_banners
       SET title = $1, subtitle = $2, badge_text = $3, image_url = $4, cta_text = $5, cta_url = $6,
           secondary_cta_text = $7, secondary_cta_url = $8, placement = $9, status = $10,
           display_order = $11, is_active = $12, updated_at = CURRENT_TIMESTAMP
       WHERE id = $13
       RETURNING *`,
      [
        data.title ? sanitizePlainText(data.title) : c.title,
        data.subtitle !== undefined ? sanitizePlainText(data.subtitle) : c.subtitle,
        data.badge_text !== undefined ? sanitizePlainText(data.badge_text) : c.badge_text,
        data.image_url !== undefined ? sanitizeSafeUrl(data.image_url) : c.image_url,
        data.cta_text !== undefined ? sanitizePlainText(data.cta_text) : c.cta_text,
        data.cta_url !== undefined ? sanitizeSafeUrl(data.cta_url) : c.cta_url,
        data.secondary_cta_text !== undefined ? sanitizePlainText(data.secondary_cta_text) : c.secondary_cta_text,
        data.secondary_cta_url !== undefined ? sanitizeSafeUrl(data.secondary_cta_url) : c.secondary_cta_url,
        data.placement || c.placement,
        data.status || c.status,
        data.display_order !== undefined ? data.display_order : c.display_order,
        data.is_active !== undefined ? Boolean(data.is_active) : c.is_active,
        id,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'banner', entityId: id, action: 'update_banner', summary: `Updated banner "${res.rows[0].title}"`, ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  static async deleteBanner(id, user, ip) {
    const res = await db.query(`DELETE FROM website_banners WHERE id = $1 RETURNING title`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('Banner not found');
    await logCmsActivity(db, user, { entityType: 'banner', entityId: id, action: 'delete_banner', summary: `Deleted banner "${res.rows[0].title}"`, ip });
    invalidatePublicCaches();
    return { deleted: true };
  }

  static async listAlbums() {
    const res = await db.query(`
      SELECT a.*, COUNT(m.id)::int AS media_count
      FROM website_gallery_albums a
      LEFT JOIN media_assets m ON m.album_id = a.id
      GROUP BY a.id
      ORDER BY a.display_order ASC, a.created_at DESC
    `);
    return res.rows;
  }

  static async createAlbum(data, user, ip) {
    const res = await db.query(
      `INSERT INTO website_gallery_albums (title, slug, description, category, cover_image_url, event_date, status, is_featured, display_order, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        sanitizePlainText(data.title),
        data.slug.toLowerCase(),
        data.description ? sanitizePlainText(data.description) : null,
        data.category || 'Campus Life',
        data.cover_image_url ? sanitizeSafeUrl(data.cover_image_url) : null,
        data.event_date || null,
        data.status || 'published',
        Boolean(data.is_featured),
        data.display_order || 0,
        user.id,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'album', entityId: res.rows[0].id, action: 'create_album', summary: `Created gallery album "${res.rows[0].title}"`, ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  static async updateAlbum(id, data, user, ip) {
    const cur = await db.query(`SELECT * FROM website_gallery_albums WHERE id = $1`, [id]);
    if (cur.rows.length === 0) throw ApiError.notFound('Gallery album not found');
    const c = cur.rows[0];
    const res = await db.query(
      `UPDATE website_gallery_albums
       SET title = $1, description = $2, category = $3, cover_image_url = $4,
           event_date = $5, status = $6, is_featured = $7, display_order = $8, updated_at = CURRENT_TIMESTAMP
       WHERE id = $9
       RETURNING *`,
      [
        data.title ? sanitizePlainText(data.title) : c.title,
        data.description !== undefined ? sanitizePlainText(data.description) : c.description,
        data.category || c.category,
        data.cover_image_url !== undefined ? sanitizeSafeUrl(data.cover_image_url) : c.cover_image_url,
        data.event_date !== undefined ? data.event_date : c.event_date,
        data.status || c.status,
        data.is_featured !== undefined ? Boolean(data.is_featured) : c.is_featured,
        data.display_order !== undefined ? data.display_order : c.display_order,
        id,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'album', entityId: id, action: 'update_album', summary: `Updated gallery album "${res.rows[0].title}"`, ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  static async deleteAlbum(id, user, ip) {
    const linked = await db.query(`SELECT COUNT(*)::int AS cnt FROM media_assets WHERE album_id = $1`, [id]);
    if (linked.rows[0]?.cnt > 0) {
      throw ApiError.conflict(`Cannot delete album with ${linked.rows[0].cnt} linked media assets. Unlink or reassign media first.`);
    }
    const res = await db.query(`DELETE FROM website_gallery_albums WHERE id = $1 RETURNING title`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('Gallery album not found');
    await logCmsActivity(db, user, { entityType: 'album', entityId: id, action: 'delete_album', summary: `Deleted gallery album "${res.rows[0].title}"`, ip });
    invalidatePublicCaches();
    return { deleted: true };
  }

  static async safeDeleteMediaAsset(id, user, ip) {
    const assetRes = await db.query(`SELECT * FROM media_assets WHERE id = $1`, [id]);
    if (assetRes.rows.length === 0) throw ApiError.notFound('Media asset not found');
    const url = assetRes.rows[0].url;

    const [bannersRef, albumsRef, pagesRef] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS cnt FROM website_banners WHERE image_url = $1 OR mobile_image_url = $1`, [url]),
      db.query(`SELECT COUNT(*)::int AS cnt FROM website_gallery_albums WHERE cover_image_url = $1`, [url]),
      db.query(`SELECT COUNT(*)::int AS cnt FROM website_pages WHERE og_image_url = $1 OR content_html LIKE $2`, [url, `%${url}%`]),
    ]);

    const refCount = (bannersRef.rows[0]?.cnt || 0) + (albumsRef.rows[0]?.cnt || 0) + (pagesRef.rows[0]?.cnt || 0);
    if (refCount > 0) {
      throw ApiError.conflict(`Cannot delete media "${assetRes.rows[0].title}": still referenced by ${refCount} published banner/album/page item(s).`);
    }

    await MediaLibraryService.safeDeleteMedia(id, { force: false }, user);
    await logCmsActivity(db, user, { entityType: 'media', entityId: id, action: 'delete_media', summary: `Deleted unused media asset "${assetRes.rows[0].title}"`, ip });
    invalidatePublicCaches();
    return { deleted: true, id };
  }

  static async listDocuments() {
    const res = await db.query(`SELECT * FROM website_public_documents ORDER BY display_order ASC, created_at DESC`);
    return res.rows;
  }

  static async createDocument(data, user, ip) {
    const res = await db.query(
      `INSERT INTO website_public_documents (title, slug, category, description, file_url, storage_key, file_size_label, academic_year, branch_code, status, is_featured, display_order, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        sanitizePlainText(data.title),
        data.slug.toLowerCase(),
        data.category || 'prospectus',
        data.description ? sanitizePlainText(data.description) : null,
        sanitizeSafeUrl(data.file_url),
        data.storage_key || null,
        data.file_size_label || 'PDF',
        data.academic_year || '2026-2027',
        data.branch_code || null,
        data.status || 'published',
        Boolean(data.is_featured),
        data.display_order || 0,
        user.id,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'document', entityId: res.rows[0].id, action: 'create_document', summary: `Published downloadable document "${res.rows[0].title}"`, ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  static async updateDocument(id, data, user, ip) {
    const cur = await db.query(`SELECT * FROM website_public_documents WHERE id = $1`, [id]);
    if (cur.rows.length === 0) throw ApiError.notFound('Document not found');
    const c = cur.rows[0];
    const res = await db.query(
      `UPDATE website_public_documents
       SET title = $1, category = $2, description = $3, file_url = $4, file_size_label = $5,
           academic_year = $6, branch_code = $7, status = $8, is_featured = $9, display_order = $10,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $11
       RETURNING *`,
      [
        data.title ? sanitizePlainText(data.title) : c.title,
        data.category || c.category,
        data.description !== undefined ? sanitizePlainText(data.description) : c.description,
        data.file_url ? sanitizeSafeUrl(data.file_url) : c.file_url,
        data.file_size_label || c.file_size_label,
        data.academic_year || c.academic_year,
        data.branch_code !== undefined ? data.branch_code : c.branch_code,
        data.status || c.status,
        data.is_featured !== undefined ? Boolean(data.is_featured) : c.is_featured,
        data.display_order !== undefined ? data.display_order : c.display_order,
        id,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'document', entityId: id, action: 'update_document', summary: `Updated document "${res.rows[0].title}"`, ip });
    return res.rows[0];
  }

  static async deleteDocument(id, user, ip) {
    const res = await db.query(`DELETE FROM website_public_documents WHERE id = $1 RETURNING title`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('Document not found');
    await logCmsActivity(db, user, { entityType: 'document', entityId: id, action: 'delete_document', summary: `Removed document "${res.rows[0].title}"`, ip });
    return { deleted: true };
  }

  // =========================================================================
  // 5. BRANCHES & FACULTY PUBLIC VISIBILITY GOVERNANCE
  // =========================================================================

  static async listBranchesForCms() {
    const res = await db.query(`
      SELECT id, code, name, display_name, branch_category, description, show_on_website,
             public_slug, public_summary, career_outcomes, highlights, brochure_url, seo_title, seo_description, is_active
      FROM branches WHERE is_deleted = FALSE ORDER BY id ASC
    `);
    return res.rows;
  }

  static async updateBranchPublicSettings(branchId, payload, user, ip) {
    const cur = await db.query(`SELECT * FROM branches WHERE id = $1 AND is_deleted = FALSE`, [branchId]);
    if (cur.rows.length === 0) throw ApiError.notFound('Branch not found');
    const c = cur.rows[0];
    const res = await db.query(
      `UPDATE branches
       SET show_on_website = $1,
           public_slug = $2,
           public_summary = $3,
           career_outcomes = $4,
           highlights = $5,
           brochure_url = $6,
           seo_title = $7,
           seo_description = $8,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9
       RETURNING id, code, name, show_on_website, public_slug, public_summary, career_outcomes, highlights, brochure_url, seo_title, seo_description`,
      [
        payload.show_on_website !== undefined ? Boolean(payload.show_on_website) : c.show_on_website,
        payload.public_slug ? String(payload.public_slug).trim().toLowerCase() : c.public_slug,
        payload.public_summary !== undefined ? sanitizePlainText(payload.public_summary) : c.public_summary,
        payload.career_outcomes !== undefined ? sanitizePlainText(payload.career_outcomes) : c.career_outcomes,
        payload.highlights !== undefined ? JSON.stringify(payload.highlights) : JSON.stringify(c.highlights || []),
        payload.brochure_url !== undefined ? sanitizeSafeUrl(payload.brochure_url) : c.brochure_url,
        payload.seo_title !== undefined ? sanitizePlainText(payload.seo_title) : c.seo_title,
        payload.seo_description !== undefined ? sanitizePlainText(payload.seo_description) : c.seo_description,
        branchId,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'branch', entityId: branchId, action: 'update_branch_public', summary: `Updated public showcase settings for branch ${c.code}`, ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  static async listFacultyForCms() {
    const res = await db.query(`
      SELECT fp.id, fp.employee_code, fp.first_name, fp.last_name, fp.designation,
             fp.qualifications, fp.specialization, fp.years_of_experience, fp.profile_photo_url,
             COALESCE(fp.is_public_visible, TRUE) AS is_public_visible,
             fp.public_slug, fp.public_bio, COALESCE(fp.show_subjects_public, TRUE) AS show_subjects_public,
             fp.public_display_order, fp.is_active, d.name AS department_name
      FROM faculty_profiles fp
      LEFT JOIN departments d ON d.id = fp.department_id
      WHERE fp.is_deleted = FALSE
      ORDER BY fp.public_display_order ASC, fp.first_name ASC
    `);
    return res.rows;
  }

  static async updateFacultyPublicSettings(facultyId, payload, user, ip) {
    const cur = await db.query(`SELECT * FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE`, [facultyId]);
    if (cur.rows.length === 0) throw ApiError.notFound('Faculty profile not found');
    const c = cur.rows[0];
    const res = await db.query(
      `UPDATE faculty_profiles
       SET is_public_visible = $1,
           public_bio = $2,
           show_subjects_public = $3,
           public_display_order = $4,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING id, employee_code, first_name, last_name, is_public_visible, public_slug, public_bio, show_subjects_public, public_display_order`,
      [
        payload.is_public_visible !== undefined ? Boolean(payload.is_public_visible) : c.is_public_visible,
        payload.public_bio !== undefined ? sanitizePlainText(payload.public_bio) : c.public_bio,
        payload.show_subjects_public !== undefined ? Boolean(payload.show_subjects_public) : c.show_subjects_public,
        payload.public_display_order !== undefined ? parseInt(payload.public_display_order, 10) : (c.public_display_order || 0),
        facultyId,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'faculty', entityId: facultyId, action: 'update_faculty_public', summary: `Updated public profile visibility for ${c.first_name} ${c.last_name}`, ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  // =========================================================================
  // 6. SEO, SETTINGS, REDIRECTS, ENQUIRIES & ACTIVITY LOGS
  // =========================================================================

  static async getWebsiteSettings() {
    const res = await db.query(`SELECT * FROM college_settings ORDER BY id ASC LIMIT 1`);
    return res.rows[0] || {};
  }

  static async updateWebsiteSettings(payload, user, ip) {
    if (payload.save_as_draft) {
      const { appearance_config, footer_config, save_as_draft, change_note, ...restSettings } = payload;
      return this.saveHomepageDraft(
        {
          settings: restSettings,
          appearance_config,
          footer_config,
          change_note: change_note || 'Saved settings/appearance draft',
        },
        user,
        ip
      );
    }

    const curRes = await db.query(`SELECT * FROM college_settings ORDER BY id ASC LIMIT 1`);
    if (curRes.rows.length === 0) throw ApiError.notFound('College settings row missing');
    const c = curRes.rows[0];

    const mergedApp = payload.appearance_config
      ? { ...(c.appearance_config || {}), ...sanitizeBuilderSections([payload.appearance_config])[0] }
      : null;
    const mergedFooter = payload.footer_config
      ? { ...(c.footer_config || {}), ...sanitizeBuilderSections([payload.footer_config])[0] }
      : null;

    const res = await db.query(
      `UPDATE college_settings
       SET seo_default_title = COALESCE($1, seo_default_title),
           seo_default_description = COALESCE($2, seo_default_description),
           seo_keywords = COALESCE($3, seo_keywords),
           og_default_image_url = COALESCE($4, og_default_image_url),
           robots_indexable = COALESCE($5, robots_indexable),
           google_analytics_id = COALESCE($6, google_analytics_id),
           footer_columns = COALESCE($7, footer_columns),
           footer_text = COALESCE($8, footer_text),
           social_links = COALESCE($9, social_links),
           admissions_banner_config = COALESCE($10, admissions_banner_config),
           facilities_showcase = COALESCE($11, facilities_showcase),
           quick_stats = COALESCE($12, quick_stats),
           theme_config = COALESCE($13, theme_config),
           campus_map_embed_url = COALESCE($14, campus_map_embed_url),
           college_name = COALESCE($15, college_name),
           short_name = COALESCE($16, short_name),
           tagline = COALESCE($17, tagline),
           estd_year = COALESCE($18, estd_year),
           accreditation_text = COALESCE($19, accreditation_text),
           email = COALESCE($20, email),
           phone = COALESCE($21, phone),
           admission_phone = COALESCE($22, admission_phone),
           admission_email = COALESCE($23, admission_email),
           office_hours = COALESCE($24, office_hours),
           address = COALESCE($25, address),
           hero_title = COALESCE($26, hero_title),
           hero_subtitle = COALESCE($27, hero_subtitle),
           hero_cta_text = COALESCE($28, hero_cta_text),
           hero_image_url = COALESCE($29, hero_image_url),
           hero_video_url = COALESCE($30, hero_video_url),
           about_text = COALESCE($31, about_text),
           vision_text = COALESCE($32, vision_text),
           mission_text = COALESCE($33, mission_text),
           chairman_name = COALESCE($34, chairman_name),
           chairman_message = COALESCE($35, chairman_message),
           chairman_photo_url = COALESCE($36, chairman_photo_url),
           principal_name = COALESCE($37, principal_name),
           principal_message = COALESCE($38, principal_message),
           principal_photo_url = COALESCE($39, principal_photo_url),
           admissions_open = COALESCE($40, admissions_open),
           admission_deadline = COALESCE($41, admission_deadline),
           show_toppers_on_homepage = COALESCE($42, show_toppers_on_homepage),
           homepage_hero_slides = COALESCE($43, homepage_hero_slides),
           leadership_profiles = COALESCE($44, leadership_profiles),
           appearance_config = COALESCE($45, appearance_config),
           footer_config = COALESCE($46, footer_config),
           primary_color = COALESCE($47, primary_color),
           secondary_color = COALESCE($48, secondary_color),
           accent_color = COALESCE($49, accent_color),
           font_family = COALESCE($50, font_family),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $51
       RETURNING *`,
      [
        payload.seo_default_title !== undefined ? sanitizePlainText(payload.seo_default_title) : null,
        payload.seo_default_description !== undefined ? sanitizePlainText(payload.seo_default_description) : null,
        payload.seo_keywords !== undefined ? sanitizePlainText(payload.seo_keywords) : null,
        payload.og_default_image_url !== undefined ? sanitizeSafeUrl(payload.og_default_image_url) : null,
        payload.robots_indexable !== undefined ? Boolean(payload.robots_indexable) : null,
        payload.google_analytics_id !== undefined ? sanitizePlainText(payload.google_analytics_id) : null,
        payload.footer_columns ? JSON.stringify(sanitizeBuilderSections(payload.footer_columns)) : null,
        payload.footer_text !== undefined ? sanitizePlainText(payload.footer_text) : null,
        payload.social_links ? JSON.stringify(sanitizeBuilderSections([payload.social_links])[0]) : null,
        payload.admissions_banner_config ? JSON.stringify(sanitizeBuilderSections([payload.admissions_banner_config])[0]) : null,
        payload.facilities_showcase ? JSON.stringify(sanitizeBuilderSections(payload.facilities_showcase)) : null,
        payload.quick_stats ? JSON.stringify(sanitizeBuilderSections(payload.quick_stats)) : null,
        payload.theme_config ? JSON.stringify(sanitizeBuilderSections([payload.theme_config])[0]) : null,
        payload.campus_map_embed_url !== undefined ? sanitizeSafeUrl(payload.campus_map_embed_url) : null,
        payload.college_name !== undefined ? sanitizePlainText(payload.college_name) : null,
        payload.short_name !== undefined ? sanitizePlainText(payload.short_name) : null,
        payload.tagline !== undefined ? sanitizePlainText(payload.tagline) : null,
        payload.estd_year !== undefined ? sanitizePlainText(payload.estd_year) : null,
        payload.accreditation_text !== undefined ? sanitizePlainText(payload.accreditation_text) : null,
        payload.email !== undefined ? sanitizePlainText(payload.email) : null,
        payload.phone !== undefined ? sanitizePlainText(payload.phone) : null,
        payload.admission_phone !== undefined ? sanitizePlainText(payload.admission_phone) : null,
        payload.admission_email !== undefined ? sanitizePlainText(payload.admission_email) : null,
        payload.office_hours !== undefined ? sanitizePlainText(payload.office_hours) : null,
        payload.address !== undefined ? sanitizePlainText(payload.address) : null,
        payload.hero_title !== undefined ? sanitizePlainText(payload.hero_title) : null,
        payload.hero_subtitle !== undefined ? sanitizePlainText(payload.hero_subtitle) : null,
        payload.hero_cta_text !== undefined ? sanitizePlainText(payload.hero_cta_text) : null,
        payload.hero_image_url !== undefined ? sanitizeSafeUrl(payload.hero_image_url) : null,
        payload.hero_video_url !== undefined ? sanitizeSafeUrl(payload.hero_video_url) : null,
        payload.about_text !== undefined ? sanitizePlainText(payload.about_text) : null,
        payload.vision_text !== undefined ? sanitizePlainText(payload.vision_text) : null,
        payload.mission_text !== undefined ? sanitizePlainText(payload.mission_text) : null,
        payload.chairman_name !== undefined ? sanitizePlainText(payload.chairman_name) : null,
        payload.chairman_message !== undefined ? sanitizePlainText(payload.chairman_message) : null,
        payload.chairman_photo_url !== undefined ? sanitizeSafeUrl(payload.chairman_photo_url) : null,
        payload.principal_name !== undefined ? sanitizePlainText(payload.principal_name) : null,
        payload.principal_message !== undefined ? sanitizePlainText(payload.principal_message) : null,
        payload.principal_photo_url !== undefined ? sanitizeSafeUrl(payload.principal_photo_url) : null,
        payload.admissions_open !== undefined ? Boolean(payload.admissions_open) : null,
        payload.admission_deadline !== undefined ? sanitizePlainText(payload.admission_deadline) : null,
        payload.show_toppers_on_homepage !== undefined ? Boolean(payload.show_toppers_on_homepage) : null,
        payload.homepage_hero_slides ? JSON.stringify(sanitizeBuilderSections(payload.homepage_hero_slides)) : null,
        payload.leadership_profiles ? JSON.stringify(sanitizeBuilderSections(payload.leadership_profiles)) : null,
        mergedApp ? JSON.stringify(mergedApp) : null,
        mergedFooter ? JSON.stringify(mergedFooter) : null,
        mergedApp?.primaryColor || payload.primary_color || null,
        mergedApp?.secondaryColor || payload.secondary_color || null,
        mergedApp?.accentColor || payload.accent_color || null,
        mergedApp?.bodyFont || payload.font_family || null,
        c.id,
      ]
    );
    await recordContentRevision(db, {
      entityType: mergedApp ? 'theme' : mergedFooter ? 'footer' : 'settings',
      entityId: String(c.id),
      previousContent: { primary_color: c.primary_color, appearance_config: c.appearance_config, footer_config: c.footer_config },
      newContent: { primary_color: res.rows[0].primary_color, appearance_config: res.rows[0].appearance_config, footer_config: res.rows[0].footer_config },
      versionNumber: c.homepage_version || 1,
      summary: payload.change_note || 'Updated website & homepage CMS settings',
      user,
    });
    await logCmsActivity(db, user, { entityType: 'settings', entityId: c.id, action: 'update_website_settings', summary: 'Updated website & homepage CMS settings', ip });
    invalidatePublicCaches();
    return res.rows[0];
  }

  static async listRedirects() {
    const res = await db.query(`SELECT * FROM website_redirects ORDER BY created_at DESC`);
    return res.rows;
  }

  static async createRedirect(data, user, ip) {
    const res = await db.query(
      `INSERT INTO website_redirects (from_path, to_path, status_code, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (from_path) DO UPDATE SET to_path = EXCLUDED.to_path, status_code = EXCLUDED.status_code, is_active = EXCLUDED.is_active, updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [data.from_path.trim(), sanitizeSafeUrl(data.to_path), data.status_code || 301, data.is_active !== false, user.id]
    );
    await logCmsActivity(db, user, { entityType: 'seo', entityId: res.rows[0].id, action: 'upsert_redirect', summary: `Configured redirect ${data.from_path} -> ${data.to_path}`, ip });
    return res.rows[0];
  }

  static async deleteRedirect(id, user, ip) {
    const res = await db.query(`DELETE FROM website_redirects WHERE id = $1 RETURNING from_path`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('Redirect not found');
    await logCmsActivity(db, user, { entityType: 'seo', entityId: id, action: 'delete_redirect', summary: `Removed redirect ${res.rows[0].from_path}`, ip });
    return { deleted: true };
  }

  static async listEnquiries({ status, search } = {}) {
    const params = [];
    const conds = [];
    if (status && status !== 'all') {
      params.push(status);
      conds.push(`status = $${params.length}`);
    }
    if (search) {
      params.push(`%${String(search).trim()}%`);
      conds.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length} OR reference_number ILIKE $${params.length} OR subject ILIKE $${params.length})`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const res = await db.query(`SELECT * FROM website_contact_enquiries ${where} ORDER BY created_at DESC LIMIT 200`, params);
    return res.rows;
  }

  static async updateEnquiry(id, payload, user, ip) {
    const cur = await db.query(`SELECT * FROM website_contact_enquiries WHERE id = $1`, [id]);
    if (cur.rows.length === 0) throw ApiError.notFound('Contact enquiry not found');
    const c = cur.rows[0];
    const nextStatus = payload.status || c.status;
    const isResponding = Boolean(payload.response_text) && nextStatus === 'responded';

    const res = await db.query(
      `UPDATE website_contact_enquiries
       SET status = $1,
           priority = COALESCE($2, priority),
           admin_notes = COALESCE($3, admin_notes),
           response_text = COALESCE($4, response_text),
           responded_by = CASE WHEN $5 THEN $6 ELSE responded_by END,
           responded_at = CASE WHEN $5 THEN CURRENT_TIMESTAMP ELSE responded_at END,
           assigned_to = COALESCE(assigned_to, $6),
           assigned_name = COALESCE(assigned_name, $7),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING *`,
      [
        nextStatus,
        payload.priority || null,
        payload.admin_notes !== undefined ? sanitizePlainText(payload.admin_notes) : null,
        payload.response_text !== undefined ? sanitizePlainText(payload.response_text) : null,
        isResponding,
        user.id,
        user.name || user.email,
        id,
      ]
    );
    await logCmsActivity(db, user, { entityType: 'enquiry', entityId: id, action: 'update_enquiry', summary: `Updated enquiry ${c.reference_number} -> ${nextStatus}`, ip });
    return res.rows[0];
  }

  static async listActivityLogs(limit = 50) {
    const res = await db.query(`SELECT * FROM website_activity_logs ORDER BY created_at DESC LIMIT $1`, [Math.min(200, parseInt(limit, 10) || 50)]);
    return res.rows;
  }

  // === EXPANDED HOMEPAGE SECTION BUILDER, SOURCES, FAQS, NEWSLETTER & REVIEWS ===
  static async listHomepageSectionTypes() {
    return HOMEPAGE_SECTION_TYPES_REGISTRY;
  }

  static async listSectionRevisions(sectionKey) {
    return HomepageExpansionService.listSectionRevisions(sectionKey);
  }

  static async restoreSectionRevision(sectionKey, revisionId, user, ip) {
    const restored = await HomepageExpansionService.restoreSectionRevision(sectionKey, revisionId, user);
    await logCmsActivity(db, user, { entityType: 'homepage', entityId: sectionKey, action: 'restore_section_revision', summary: `Restored revision ${revisionId} for section "${sectionKey}"`, ip });
    return restored;
  }

  static async getAdminSourceOptions() {
    return HomepageExpansionService.getAdminSourceOptions();
  }

  static async listAdminFaqs() {
    return HomepageExpansionService.listAdminFaqs();
  }

  static async upsertFaq(payload, user, ip) {
    const saved = await HomepageExpansionService.upsertFaq(payload, user);
    await logCmsActivity(db, user, { entityType: 'faq', entityId: saved.id, action: 'upsert_faq', summary: `Saved FAQ "${saved.question.slice(0, 60)}"`, ip });
    invalidatePublicCaches();
    return saved;
  }

  static async deleteFaq(id, user, ip) {
    const res = await HomepageExpansionService.deleteFaq(id);
    await logCmsActivity(db, user, { entityType: 'faq', entityId: id, action: 'delete_faq', summary: `Deleted FAQ ${id}`, ip });
    invalidatePublicCaches();
    return res;
  }

  static async subscribeNewsletter(payload, ip) {
    return HomepageExpansionService.subscribeNewsletter(payload, ip);
  }

  static async unsubscribeNewsletter(payload) {
    return HomepageExpansionService.unsubscribeNewsletter(payload);
  }

  static async listNewsletterSubscribers() {
    return HomepageExpansionService.listNewsletterSubscribers();
  }

  static async deleteNewsletterSubscriber(id, user, ip) {
    const res = await HomepageExpansionService.deleteNewsletterSubscriber(id);
    await logCmsActivity(db, user, { entityType: 'newsletter', entityId: id, action: 'delete_subscriber', summary: `Removed newsletter subscriber ${id}`, ip });
    return res;
  }

  static async moderateReviewStatus(id, status, user, ip) {
    const res = await HomepageExpansionService.moderateReviewStatus(id, status, user);
    await logCmsActivity(db, user, { entityType: 'review', entityId: id, action: `review_${status}`, summary: `Moderated review ${id} -> ${status}`, ip });
    invalidatePublicCaches();
    return res;
  }
}
