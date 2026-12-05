import crypto from 'crypto';
import { db, withTransaction } from '../database/index.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { sanitizePlainText, sanitizeRichHtml, sanitizeSafeUrl, sanitizeBuilderSections } from '../utils/htmlSanitizer.js';
import { sendTransactionalEmail } from './email.service.js';

export const ALLOWED_CUSTOM_BLOCK_TYPES = new Set([
  'heading',
  'paragraph',
  'image',
  'image_text',
  'button',
  'statistics',
  'card_grid',
  'feature_grid',
  'gallery',
  'video_embed',
  'download_list',
  'link_list',
  'quote',
  'faq',
  'announcement_list',
  'event_list',
  'divider',
  'spacer',
]);

export const HOMEPAGE_SECTION_TYPES_REGISTRY = [
  { type: 'hero', label: 'Hero Banner & Admissions Callout', category: 'Core' },
  { type: 'announcement_bar', label: 'Top Announcement Ticker / Bar', category: 'Updates' },
  { type: 'principal_message', label: "Principal's Welcome Message", category: 'Leadership' },
  { type: 'chairman_message', label: "Chairman's Message", category: 'Leadership' },
  { type: 'vision_mission', label: 'Vision, Mission & Core Values', category: 'Identity' },
  { type: 'about', label: 'College Introduction', category: 'Identity' },
  { type: 'stats', label: 'Quick Statistics Strip', category: 'Metrics' },
  { type: 'student_features', label: 'Why Choose Us / Feature Highlights', category: 'Identity' },
  { type: 'branches', label: 'Department & Academic Program Showcase', category: 'Academics' },
  { type: 'faculty_highlights', label: 'Faculty Spotlight', category: 'Academics' },
  { type: 'achievements', label: 'Student Success Stories & Rankers', category: 'Recognition' },
  { type: 'facilities', label: 'Campus Facilities Expanded Showcase', category: 'Campus' },
  { type: 'gallery', label: 'Campus Photo Gallery & Lightbox', category: 'Campus' },
  { type: 'events', label: 'Upcoming Events & Activities', category: 'Schedule' },
  { type: 'calendar', label: 'Academic Calendar & Important Dates', category: 'Schedule' },
  { type: 'quick_resources', label: 'Important Downloads & Student Resources', category: 'Resources' },
  { type: 'campus_life', label: 'Student Life & Extracurricular Activities', category: 'Campus' },
  { type: 'portal_quick_links', label: 'Parent & Student Information Center', category: 'Portals' },
  { type: 'faq', label: 'Frequently Asked Questions (FAQ)', category: 'Support' },
  { type: 'contact_cta', label: 'Campus Location & Visit Information', category: 'Contact' },
  { type: 'reviews', label: 'Testimonials & Feedback Highlights', category: 'Recognition' },
  { type: 'admission_info', label: 'Final Admission Information Campaign', category: 'Admissions' },
  { type: 'admissions_cta', label: 'Admission Call-to-Action Banner', category: 'Admissions' },
  { type: 'newsletter', label: 'Newsletter / College Updates Subscription', category: 'Engagement' },
  { type: 'custom', label: 'Custom Section Builder (18 Safe Blocks)', category: 'Builder' },
];

function sanitizeVideoEmbedUrl(rawUrl) {
  if (!rawUrl) return null;
  const cleaned = String(rawUrl).trim();
  if (/^(?:javascript|vbscript|data):/i.test(cleaned)) {
    throw ApiError.badRequest('Video URL uses a forbidden scheme.', 'UNSAFE_VIDEO_URL');
  }
  let u;
  try {
    u = new URL(cleaned);
  } catch {
    throw ApiError.badRequest('Video embed URL must be a valid https:// YouTube or Vimeo link.', 'INVALID_VIDEO_URL');
  }
  const host = u.hostname.toLowerCase();
  if (host.includes('youtube.com')) {
    const v = u.searchParams.get('v');
    if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`;
    if (u.pathname.startsWith('/embed/')) return `https://www.youtube.com${u.pathname}`;
  }
  if (host === 'youtu.be') {
    const id = u.pathname.replace(/^\//, '').split('/')[0];
    if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
  }
  if (host.includes('vimeo.com')) {
    const id = u.pathname.replace(/^\//, '').split('/').pop();
    if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
  }
  throw ApiError.badRequest('Only verified YouTube or Vimeo HTTPS URLs are permitted for video embeds.', 'UNTRUSTED_VIDEO_PROVIDER');
}

function assertSafeRichTextAndNoScripts(val) {
  if (val === null || val === undefined) return;
  const str = typeof val === 'string' ? val : JSON.stringify(val);
  if (/<\s*script\b|javascript\s*:|vbscript\s*:|on[a-z]+\s*=/i.test(str)) {
    throw ApiError.badRequest('Executable scripts or unsafe inline event handlers are strictly forbidden.', 'UNSAFE_CONTENT_BLOCKED');
  }
}

export class HomepageExpansionService {
  static validateCustomBlocks(blocks = []) {
    if (!Array.isArray(blocks)) return [];
    const cleaned = [];
    for (let i = 0; i < blocks.length; i += 1) {
      const b = blocks[i];
      if (!b || typeof b !== 'object') continue;
      const blockType = String(b.block_type || '').trim();
      if (!ALLOWED_CUSTOM_BLOCK_TYPES.has(blockType)) {
        throw ApiError.badRequest(`Unsupported custom block type "${blockType}".`, 'UNSUPPORTED_BLOCK_TYPE');
      }
      assertSafeRichTextAndNoScripts(b.content);
      assertSafeRichTextAndNoScripts(b.style);

      const safeContent = sanitizeBuilderSections([b.content || {}])[0] || {};
      if (blockType === 'video_embed' && safeContent.videoUrl) {
        safeContent.videoUrl = sanitizeVideoEmbedUrl(safeContent.videoUrl);
      }
      if (blockType === 'paragraph' || blockType === 'faq') {
        if (safeContent.html) safeContent.html = sanitizeRichHtml(safeContent.html);
      }

      cleaned.push({
        id: b.id || crypto.randomUUID(),
        block_type: blockType,
        content: safeContent,
        style: sanitizeBuilderSections([b.style || {}])[0] || {},
        display_order: Number.isFinite(Number(b.display_order)) ? Number(b.display_order) : i + 1,
        is_visible: b.is_visible !== false,
      });
    }
    return cleaned;
  }

  static async validateMediaReferencesInConfig(clientOrDb, configObj) {
    if (!configObj || typeof configObj !== 'object') return;
    const candidateIds = new Set();
    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      for (const [k, v] of Object.entries(node)) {
        if ((k === 'media_asset_id' || k === 'imageMediaId') && typeof v === 'string' && v.trim()) {
          candidateIds.add(v.trim());
        } else if (v && typeof v === 'object') {
          walk(v);
        }
      }
    };
    walk(configObj);

    if (candidateIds.size === 0) return;
    const res = await clientOrDb.query(
      `SELECT id, access_scope, is_deleted FROM media_assets WHERE id = ANY($1::uuid[])`,
      [Array.from(candidateIds)]
    );
    const byId = new Map(res.rows.map((r) => [String(r.id), r]));
    for (const id of candidateIds) {
      const asset = byId.get(id);
      if (!asset || asset.is_deleted) {
        throw ApiError.badRequest(`Referenced Media Asset (${id}) does not exist or has been deleted.`, 'MEDIA_NOT_FOUND');
      }
      if (asset.access_scope === 'private') {
        throw ApiError.badRequest(`Private Media Asset (${id}) cannot be published on a public homepage section.`, 'PRIVATE_MEDIA_FORBIDDEN');
      }
    }
  }

  static async syncNormalizedSectionRecords(clientOrDb, sectionRow, prevRow = null, user = null, changeNote = null) {
    if (!sectionRow?.id) return;

    // 1. Validate custom blocks if present
    const cfg = sectionRow.draft_snapshot?.section_config || sectionRow.section_config || {};
    if (Array.isArray(cfg.blocks)) {
      const cleanBlocks = this.validateCustomBlocks(cfg.blocks);
      await clientOrDb.query(`DELETE FROM website_homepage_section_blocks WHERE section_id = $1`, [sectionRow.id]);
      for (let idx = 0; idx < cleanBlocks.length; idx += 1) {
        const blk = cleanBlocks[idx];
        await clientOrDb.query(
          `INSERT INTO website_homepage_section_blocks (section_id, block_type, content, display_order, is_visible)
           VALUES ($1, $2, $3, $4, $5)`,
          [sectionRow.id, blk.block_type, JSON.stringify({ ...blk.content, style: blk.style }), idx + 1, blk.is_visible]
        );
      }
    }

    // 2. Validate media references & sync website_homepage_section_media
    await this.validateMediaReferencesInConfig(clientOrDb, cfg);

    // 3. Record per-section revision cleanly
    const verRes = await clientOrDb.query(
      `SELECT COALESCE(MAX(version_number), 0)::int AS m FROM website_homepage_section_revisions WHERE section_id = $1`,
      [sectionRow.id]
    );
    const nextVer = (verRes.rows[0]?.m || 0) + 1;
    await clientOrDb.query(
      `INSERT INTO website_homepage_section_revisions (section_id, previous_configuration, new_configuration, version_number, changed_by, changed_by_name)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        sectionRow.id,
        prevRow ? JSON.stringify(prevRow) : null,
        JSON.stringify(sectionRow),
        nextVer,
        user?.userId || user?.id || null,
        user?.name || user?.email || 'Chairman CMS',
      ]
    );
  }

  static async listSectionRevisions(sectionKey) {
    const secRes = await db.query(`SELECT id, section_key, display_name FROM homepage_section_settings WHERE section_key = $1`, [sectionKey]);
    const sec = secRes.rows[0];
    if (!sec) throw ApiError.notFound('Homepage section not found.');
    const revRes = await db.query(
      `SELECT * FROM website_homepage_section_revisions WHERE section_id = $1 ORDER BY changed_at DESC LIMIT 40`,
      [sec.id]
    );
    return { section: sec, revisions: revRes.rows };
  }

  static async restoreSectionRevision(sectionKey, revisionId, user) {
    const secRes = await db.query(`SELECT * FROM homepage_section_settings WHERE section_key = $1`, [sectionKey]);
    const sec = secRes.rows[0];
    if (!sec) throw ApiError.notFound('Homepage section not found.');

    const revRes = await db.query(
      `SELECT * FROM website_homepage_section_revisions WHERE id = $1 AND section_id = $2`,
      [revisionId, sec.id]
    );
    const rev = revRes.rows[0];
    if (!rev) throw ApiError.notFound('Section revision not found.');
    const snap = rev.previous_configuration || rev.new_configuration;
    if (!snap) throw ApiError.badRequest('Revision snapshot is empty.');

    const draftSnap = {
      display_name: snap.display_name || sec.display_name,
      is_visible: snap.is_visible !== false,
      heading: snap.heading || null,
      subheading: snap.subheading || null,
      max_items: snap.max_items || sec.max_items || 4,
      layout_style: snap.layout_style || sec.layout_style || 'grid',
      section_config: snap.section_config || {},
      style_config: snap.style_config || {},
    };

    const upd = await db.query(
      `UPDATE homepage_section_settings
       SET draft_snapshot = $1, updated_by = $2, updated_by_name = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING *`,
      [JSON.stringify(draftSnap), user?.userId || user?.id || null, user?.name || user?.email || 'Chairman CMS', sec.id]
    );

    await db.query(`UPDATE college_settings SET homepage_draft_status = 'DRAFT' WHERE id = (SELECT id FROM college_settings ORDER BY id ASC LIMIT 1)`);
    await this.syncNormalizedSectionRecords(db, upd.rows[0], sec, user, `Restored section "${sectionKey}" to revision v${rev.version_number}`);
    return upd.rows[0];
  }

  static async getExpandedPublicBootstrapData() {
    const [eventsRes, pubEventsRes, calRes, docsRes, campRes, faqsRes, libRes] = await Promise.all([
      db.query(
        `SELECT id, title, description, category, venue, start_date, end_date, image_url
         FROM events
         WHERE is_public = TRUE
         ORDER BY start_date DESC NULLS LAST, created_at DESC
         LIMIT 20`
      ).catch(() => ({ rows: [] })),
      db.query(
        `SELECT p.id, p.title, p.slug, p.summary AS description, p.featured_image_url AS image_url,
                ce.start_datetime AS start_date, ce.venue, 'Campus Event' AS category
         FROM college_publications p
         LEFT JOIN college_events ce ON ce.publication_id = p.id
         WHERE p.content_type = 'event' AND p.status = 'published'
         ORDER BY COALESCE(ce.start_datetime, p.publish_at, p.created_at) DESC
         LIMIT 20`
      ).catch(() => ({ rows: [] })),
      db.query(
        `SELECT id, event_title, event_description, event_type, start_date, end_date, start_time, end_time, is_holiday
         FROM academic_calendar_events
         WHERE COALESCE(LOWER(visibility), 'public') IN ('all', 'public', 'students_parents')
           AND COALESCE(LOWER(status), 'published') NOT IN ('cancelled', 'draft', 'archived')
         ORDER BY start_date ASC
         LIMIT 25`
      ).catch(() => ({ rows: [] })),
      db.query(
        `SELECT id, title, slug, category, description, file_url, file_size_label, academic_year, branch_code, download_count, is_featured, display_order
         FROM website_public_documents
         WHERE status = 'published'
         ORDER BY is_featured DESC, display_order ASC, created_at DESC
         LIMIT 20`
      ).catch(() => ({ rows: [] })),
      db.query(
        `SELECT id, title, code, campaign_name, description, start_date, end_date, extended_deadline, status,
                application_fee, selection_method, instructions, contact_email, contact_phone,
                prospectus_url, brochure_url, available_branches, banner_url
         FROM admission_campaigns
         WHERE is_published = TRUE AND COALESCE(LOWER(status), 'open') IN ('open', 'active', 'published', 'upcoming')
         ORDER BY start_date DESC NULLS LAST, created_at DESC
         LIMIT 6`
      ).catch(() => ({ rows: [] })),
      db.query(
        `SELECT id, category, question, answer_html, link_url, link_label, is_featured, display_order
         FROM website_faqs
         WHERE is_visible = TRUE
         ORDER BY is_featured DESC, display_order ASC, created_at ASC`
      ).catch(() => ({ rows: [] })),
      db.query(
        `SELECT COUNT(*)::int AS total_titles, COALESCE(SUM(COALESCE(total_copies, 1)), 0)::int AS total_volumes
         FROM library_books
         WHERE COALESCE(is_archived, FALSE) = FALSE AND COALESCE(is_restricted_circulation, FALSE) = FALSE`
      ).catch(() => ({ rows: [{ total_titles: 0, total_volumes: 0 }] })),
    ]);

    const mergedEvents = [...eventsRes.rows];
    const seenEventTitles = new Set(mergedEvents.map((e) => String(e.title || '').toLowerCase()));
    for (const pe of pubEventsRes.rows) {
      if (!seenEventTitles.has(String(pe.title || '').toLowerCase())) {
        mergedEvents.push(pe);
      }
    }

    return {
      publicEvents: mergedEvents.slice(0, 20),
      academicCalendar: calRes.rows,
      publicDocuments: docsRes.rows,
      admissionCampaigns: campRes.rows,
      faqs: faqsRes.rows,
      librarySummary: libRes.rows[0] || { total_titles: 0, total_volumes: 0 },
      newsletterConfigured: Boolean(env.BREVO_API_KEY),
    };
  }

  static async getAdminSourceOptions() {
    const [branches, faculty, events, calendar, docs, campaigns, achievements, reviews, albums, toppers] = await Promise.all([
      db.query(`SELECT id, code, name, display_name, public_slug, branch_category, seat_capacity, show_on_website FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY display_order ASC, id ASC`),
      db.query(`SELECT id, first_name, last_name, designation, specialization, public_slug, profile_photo_url, is_public_visible FROM faculty_profiles WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY first_name ASC`),
      db.query(`SELECT id, title, category, venue, start_date, image_url, is_public FROM events ORDER BY start_date DESC NULLS LAST LIMIT 50`).catch(() => ({ rows: [] })),
      db.query(`SELECT id, event_title, event_type, start_date, end_date, visibility, status FROM academic_calendar_events ORDER BY start_date ASC LIMIT 50`).catch(() => ({ rows: [] })),
      db.query(`SELECT id, title, slug, category, file_url, file_size_label, status FROM website_public_documents ORDER BY display_order ASC, created_at DESC LIMIT 50`).catch(() => ({ rows: [] })),
      db.query(`SELECT id, title, code, status, is_published, start_date, end_date FROM admission_campaigns ORDER BY created_at DESC LIMIT 20`).catch(() => ({ rows: [] })),
      db.query(`SELECT id, recipient_name, recipient_role, achievement_title, category, rank_or_score, description, photo_url, award_date FROM college_achievements ORDER BY created_at DESC LIMIT 50`).catch(() => ({ rows: [] })),
      db.query(`SELECT id, author_name, affiliation_type, rating, review_text, branch, status, created_at FROM college_reviews ORDER BY created_at DESC LIMIT 60`).catch(() => ({ rows: [] })),
      db.query(`SELECT id, title, slug, category, cover_image_url, status FROM website_gallery_albums ORDER BY display_order ASC, created_at DESC LIMIT 30`).catch(() => ({ rows: [] })),
      db.query(`SELECT id, student_name, rank_position, exam_name, branch_name, academic_year_name, percentage, description, photo_url, is_published FROM academic_toppers WHERE COALESCE(is_archived, FALSE) = FALSE AND COALESCE(is_published, TRUE) = TRUE ORDER BY created_at DESC LIMIT 30`).catch(() => ({ rows: [] })),
    ]);

    return {
      branches: branches.rows,
      faculty: faculty.rows,
      events: events.rows,
      calendar: calendar.rows,
      documents: docs.rows,
      campaigns: campaigns.rows,
      achievements: achievements.rows,
      reviews: reviews.rows,
      albums: albums.rows,
      toppers: toppers.rows,
    };
  }

  // === FAQs CRUD ===
  static async listAdminFaqs() {
    const res = await db.query(`SELECT * FROM website_faqs ORDER BY is_featured DESC, display_order ASC, created_at ASC`);
    return res.rows;
  }

  static async upsertFaq(payload, user) {
    assertSafeRichTextAndNoScripts(payload.question);
    assertSafeRichTextAndNoScripts(payload.answer_html);
    const question = sanitizePlainText(payload.question || '').slice(0, 500);
    if (!question) throw ApiError.badRequest('FAQ question is required.');
    const answerHtml = sanitizeRichHtml(payload.answer_html || '');
    if (!answerHtml) throw ApiError.badRequest('FAQ answer is required.');

    const cleanLink = payload.link_url ? sanitizeSafeUrl(payload.link_url) : null;
    const category = sanitizePlainText(payload.category || 'Admissions').slice(0, 80);
    const uid = user?.userId || user?.id || null;

    if (payload.id) {
      const res = await db.query(
        `UPDATE website_faqs
         SET category = $1, question = $2, answer_html = $3, link_url = $4, link_label = $5,
             is_featured = $6, display_order = $7, is_visible = $8, updated_by = $9, updated_at = CURRENT_TIMESTAMP
         WHERE id = $10
         RETURNING *`,
        [
          category,
          question,
          answerHtml,
          cleanLink,
          payload.link_label ? sanitizePlainText(payload.link_label).slice(0, 120) : null,
          Boolean(payload.is_featured),
          Number(payload.display_order) || 0,
          payload.is_visible !== false,
          uid,
          payload.id,
        ]
      );
      if (!res.rows[0]) throw ApiError.notFound('FAQ entry not found.');
      return res.rows[0];
    }

    const res = await db.query(
      `INSERT INTO website_faqs (category, question, answer_html, link_url, link_label, is_featured, display_order, is_visible, created_by, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)
       RETURNING *`,
      [
        category,
        question,
        answerHtml,
        cleanLink,
        payload.link_label ? sanitizePlainText(payload.link_label).slice(0, 120) : null,
        Boolean(payload.is_featured),
        Number(payload.display_order) || 0,
        payload.is_visible !== false,
        uid,
      ]
    );
    return res.rows[0];
  }

  static async deleteFaq(id) {
    const res = await db.query(`DELETE FROM website_faqs WHERE id = $1 RETURNING id`, [id]);
    if (!res.rows[0]) throw ApiError.notFound('FAQ entry not found.');
    return { deleted: true, id };
  }

  // === NEWSLETTER SUBSCRIPTION ===
  static async subscribeNewsletter({ email, consent = false, source_section = 'homepage_newsletter' }, ip = null) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      throw ApiError.badRequest('Please enter a valid email address.', 'INVALID_EMAIL');
    }
    if (consent !== true) {
      throw ApiError.badRequest('Please confirm consent to receive public institutional updates.', 'CONSENT_REQUIRED');
    }

    const existing = await db.query(`SELECT id, status, unsubscribe_token FROM website_newsletter_subscribers WHERE email = $1 LIMIT 1`, [cleanEmail]);
    if (existing.rows[0]?.status === 'active') {
      return {
        subscribed: true,
        alreadySubscribed: true,
        emailDispatched: false,
        message: 'This email address is already subscribed to college updates.',
      };
    }

    const token = crypto.randomBytes(24).toString('hex');
    await db.query(
      `INSERT INTO website_newsletter_subscribers (email, consent_given, consent_ip, unsubscribe_token, status, source_section)
       VALUES ($1, TRUE, $2, $3, 'active', $4)
       ON CONFLICT (email) DO UPDATE SET
         consent_given = TRUE,
         consent_ip = EXCLUDED.consent_ip,
         consent_timestamp = CURRENT_TIMESTAMP,
         status = 'active',
         unsubscribed_at = NULL`,
      [cleanEmail, ip || null, token, sanitizePlainText(source_section).slice(0, 80)]
    );

    let emailDispatched = false;
    if (env.BREVO_API_KEY) {
      const sendRes = await sendTransactionalEmail({
        to: cleanEmail,
        subject: 'Subscription Confirmed — Official College Updates',
        textContent: `Thank you for subscribing to public college announcements. To unsubscribe at any time, reference token: ${token}`,
      }).catch(() => ({ success: false }));
      emailDispatched = Boolean(sendRes?.success && !sendRes?.simulated);
    }

    return {
      subscribed: true,
      alreadySubscribed: false,
      emailDispatched,
      message: emailDispatched
        ? 'Subscribed successfully! A confirmation email has been dispatched.'
        : 'Subscribed successfully! You are now registered on the official college updates list.',
    };
  }

  static async unsubscribeNewsletter({ email, token }) {
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const cleanToken = token ? String(token).trim() : null;
    if (!cleanEmail && !cleanToken) {
      throw ApiError.badRequest('Provide your subscribed email or unsubscribe token.');
    }
    const res = await db.query(
      `UPDATE website_newsletter_subscribers
       SET status = 'unsubscribed', unsubscribed_at = CURRENT_TIMESTAMP
       WHERE ($1::text IS NOT NULL AND unsubscribe_token = $1)
          OR ($2::text IS NOT NULL AND email = $2)
       RETURNING id, status`,
      [cleanToken, cleanEmail]
    );
    if (!res.rows[0]) throw ApiError.notFound('Subscriber record not found.');
    return { unsubscribed: true };
  }

  static async listNewsletterSubscribers() {
    const res = await db.query(
      `SELECT id, email, consent_given, consent_timestamp, status, source_section, created_at, unsubscribed_at
       FROM website_newsletter_subscribers
       ORDER BY created_at DESC LIMIT 200`
    );
    return {
      subscribers: res.rows,
      activeCount: res.rows.filter((r) => r.status === 'active').length,
      emailConfigured: Boolean(env.BREVO_API_KEY),
    };
  }

  static async deleteNewsletterSubscriber(id) {
    const res = await db.query(`DELETE FROM website_newsletter_subscribers WHERE id = $1 RETURNING id`, [id]);
    if (!res.rows[0]) throw ApiError.notFound('Subscriber not found.');
    return { deleted: true, id };
  }

  static async moderateReviewStatus(id, status, user) {
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      throw ApiError.badRequest('Status must be approved, rejected, or pending.');
    }
    const res = await db.query(
      `UPDATE college_reviews
       SET status = $1, moderated_by = $2, moderated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [status, user?.userId || user?.id || null, id]
    );
    if (!res.rows[0]) throw ApiError.notFound('Testimonial / review record not found.');
    return res.rows[0];
  }
}

export default HomepageExpansionService;
