import { db } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { SuperadminService } from './superadmin.service.js';
import { cache } from '../utils/cache.js';

function slugify(text) {
  const base = text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
  return `${base.slice(0, 80)}-${Date.now().toString(36)}`;
}

export class PublicationService {
  /**
   * List publications with filters (type, status, search, pagination)
   */
  static async listPublications({ contentType, status, search, isFeatured, page = 1, limit = 20 } = {}) {
    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
    const params = [];
    const conditions = [];

    if (contentType && contentType !== 'all') {
      params.push(contentType);
      conditions.push(`p.content_type = $${params.length}`);
    }

    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`p.status = $${params.length}`);
    }

    if (typeof isFeatured === 'boolean') {
      params.push(isFeatured);
      conditions.push(`p.is_featured = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(p.title ILIKE $${params.length} OR p.summary ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        p.*,
        u.email as author_email,
        cn.notice_number, cn.category as notice_category, cn.is_urgent as notice_is_urgent,
        cna.read_time, cna.category as news_category,
        ch.holiday_name, ch.start_date as holiday_start, ch.end_date as holiday_end, ch.holiday_type,
        ce.event_title, ce.start_datetime as event_start, ce.venue as event_venue,
        ca.recipient_name as achieve_recipient, ca.achievement_title as achieve_title, ca.rank_or_score as achieve_rank
      FROM college_publications p
      LEFT JOIN users u ON p.author_id = u.id
      LEFT JOIN college_notices cn ON cn.publication_id = p.id
      LEFT JOIN college_news_articles cna ON cna.publication_id = p.id
      LEFT JOIN college_holidays ch ON ch.publication_id = p.id
      LEFT JOIN college_events ce ON ce.publication_id = p.id
      LEFT JOIN college_achievements ca ON ca.publication_id = p.id
      ${whereClause}
      ORDER BY p.is_pinned DESC, p.priority DESC, p.publish_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    params.push(parseInt(limit, 10), offset);

    const [rowsRes, countRes] = await Promise.all([
      db.query(query, params),
      db.query(`SELECT COUNT(*) as total FROM college_publications p ${whereClause}`, params.slice(0, -2)),
    ]);

    return {
      publications: rowsRes.rows,
      pagination: {
        total: parseInt(countRes.rows[0]?.total || 0, 10),
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
      },
    };
  }

  /**
   * Get single publication by ID or Slug
   */
  static async getPublicationByIdOrSlug(identifier) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(identifier);
    const whereCond = isUuid ? 'p.id = $1' : 'p.slug = $1';

    const res = await db.query(
      `SELECT 
        p.*,
        cn.notice_number, cn.category as notice_category, cn.is_urgent as notice_is_urgent, cn.valid_until as notice_valid_until,
        cna.read_time, cna.category as news_category, cna.tags as news_tags,
        ch.holiday_name, ch.start_date as holiday_start, ch.end_date as holiday_end, ch.holiday_type, ch.applies_to as holiday_applies_to,
        ce.event_title, ce.start_datetime as event_start, ce.end_datetime as event_end, ce.venue as event_venue, ce.organizer as event_organizer,
        ca.recipient_name as achieve_recipient, ca.achievement_title as achieve_title, ca.category as achieve_category, ca.rank_or_score as achieve_rank, ca.photo_url as achieve_photo
       FROM college_publications p
       LEFT JOIN college_notices cn ON cn.publication_id = p.id
       LEFT JOIN college_news_articles cna ON cna.publication_id = p.id
       LEFT JOIN college_holidays ch ON ch.publication_id = p.id
       LEFT JOIN college_events ce ON ce.publication_id = p.id
       LEFT JOIN college_achievements ca ON ca.publication_id = p.id
       WHERE ${whereCond}`,
      [identifier]
    );

    if (res.rows.length === 0) throw ApiError.notFound('Publication not found');

    // Increment view count asynchronously
    db.query(`UPDATE college_publications SET view_count = view_count + 1 WHERE id = $1`, [res.rows[0].id]).catch(() => {});

    return res.rows[0];
  }

  /**
   * Create a new college publication
   */
  static async createPublication(data, adminUser) {
    const {
      title, contentType, summary, contentBody, featuredImageUrl,
      isFeatured = false, isPinned = false, priority = 0, status = 'published',
      targetAudience = 'all', metadata = {},
      // Specialized fields
      noticeNumber, noticeCategory, isUrgent, validUntil,
      newsCategory, readTime, newsTags,
      holidayName, holidayStart, holidayEnd, holidayType,
      eventTitle, eventStart, eventEnd, venue, organizer,
      recipientName, achievementTitle, achieveCategory, rankOrScore,
    } = data;

    if (!title || !contentType || !summary) {
      throw ApiError.badRequest('Required fields: title, contentType, summary');
    }

    const slug = slugify(title);

    const pubRes = await db.query(
      `INSERT INTO college_publications
       (title, slug, content_type, source_module, summary, content_body, featured_image_url, is_featured, is_pinned, priority, status, target_audience, author_id, author_name, metadata)
       VALUES ($1, $2, $3, 'admin', $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        title, slug, contentType, summary, contentBody || null,
        featuredImageUrl || null, Boolean(isFeatured), Boolean(isPinned),
        parseInt(priority, 10) || 0, status, targetAudience,
        adminUser.id, adminUser.name || 'College Administration',
        JSON.stringify(metadata || {}),
      ]
    );

    const pub = pubRes.rows[0];

    // Specialized insertion based on content_type
    if (contentType === 'notice') {
      await db.query(
        `INSERT INTO college_notices (publication_id, notice_number, title, category, is_urgent, valid_until)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          pub.id,
          noticeNumber || `NOT/${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}`,
          title,
          noticeCategory || 'General',
          Boolean(isUrgent),
          validUntil || null,
        ]
      );
    } else if (contentType === 'news') {
      await db.query(
        `INSERT INTO college_news_articles (publication_id, title, category, author, read_time, tags)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          pub.id,
          title,
          newsCategory || 'Campus News',
          adminUser.name || 'Editorial Board',
          readTime || '3 min read',
          newsTags || ['Campus'],
        ]
      );
    } else if (contentType === 'holiday') {
      await db.query(
        `INSERT INTO college_holidays (publication_id, holiday_name, start_date, end_date, holiday_type)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          pub.id,
          holidayName || title,
          holidayStart || new Date().toISOString().split('T')[0],
          holidayEnd || holidayStart || new Date().toISOString().split('T')[0],
          holidayType || 'Institutional Holiday',
        ]
      );
    } else if (contentType === 'event') {
      await db.query(
        `INSERT INTO college_events (publication_id, event_title, start_datetime, end_datetime, venue, organizer, banner_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          pub.id,
          eventTitle || title,
          eventStart || new Date().toISOString(),
          eventEnd || eventStart || new Date().toISOString(),
          venue || 'College Auditorium',
          organizer || 'Administration',
          featuredImageUrl || null,
        ]
      );
    } else if (contentType === 'achievement') {
      await db.query(
        `INSERT INTO college_achievements (publication_id, recipient_name, achievement_title, category, rank_or_score, photo_url)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          pub.id,
          recipientName || 'Outstanding Scholar',
          achievementTitle || title,
          achieveCategory || 'Academic Excellence',
          rankOrScore || null,
          featuredImageUrl || null,
        ]
      );
    }

    await SuperadminService.logAdminAudit({
      actorId: adminUser.id,
      actorName: adminUser.name || 'Admin',
      actorRole: adminUser.role || 'principal',
      action: 'CREATE_PUBLICATION',
      entityType: 'college_publications',
      entityId: pub.id,
      previousState: null,
      newState: { title, contentType, status },
      reason: `Published new ${contentType}: ${title}`,
    });

    cache.invalidatePrefix('public:');
    return {
      message: 'Publication created successfully',
      publication: pub,
    };
  }

  /**
   * Update existing publication
   */
  static async updatePublication(id, data, adminUser) {
    const existing = await db.query(`SELECT * FROM college_publications WHERE id = $1`, [id]);
    if (existing.rows.length === 0) throw ApiError.notFound('Publication not found');

    const fields = [];
    const values = [];

    const allowedFields = [
      'title', 'summary', 'content_body', 'featured_image_url',
      'is_featured', 'is_pinned', 'priority', 'status', 'target_audience',
    ];

    allowedFields.forEach(field => {
      const camel = field.replace(/_([a-z])/g, g => g[1].toUpperCase());
      if (data[camel] !== undefined || data[field] !== undefined) {
        values.push(data[camel] !== undefined ? data[camel] : data[field]);
        fields.push(`${field} = $${values.length}`);
      }
    });

    if (fields.length > 0) {
      values.push(id);
      await db.query(
        `UPDATE college_publications SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length}`,
        values
      );
    }

    cache.invalidatePrefix('public:');
    return { message: 'Publication updated successfully' };
  }

  /**
   * Toggle publication publish status
   */
  static async togglePublishStatus(id, newStatus, adminUser) {
    const res = await db.query(
      `UPDATE college_publications 
       SET status = $1, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2 RETURNING *`,
      [newStatus, id]
    );

    if (res.rows.length === 0) throw ApiError.notFound('Publication not found');
    cache.invalidatePrefix('public:');

    return { message: `Publication status changed to ${newStatus}`, status: newStatus };
  }

  /**
   * Delete publication
   */
  static async deletePublication(id, adminUser) {
    const res = await db.query(`DELETE FROM college_publications WHERE id = $1 RETURNING *`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('Publication not found');

    await SuperadminService.logAdminAudit({
      actorId: adminUser.id,
      actorName: adminUser.name || 'Admin',
      actorRole: adminUser.role || 'chairman',
      action: 'DELETE_PUBLICATION',
      entityType: 'college_publications',
      entityId: id,
      previousState: { title: res.rows[0].title },
      newState: null,
      reason: 'Publication deleted by administrator',
    });

    cache.invalidatePrefix('public:');
    return { message: 'Publication deleted successfully' };
  }

  // =========================================================================
  // HOMEPAGE SECTIONS CONFIGURATION
  // =========================================================================

  static async getHomepageSections() {
    const res = await db.query(`SELECT * FROM homepage_section_settings ORDER BY display_order ASC`);
    return res.rows;
  }

  static async updateHomepageSection(sectionKey, data, adminUser) {
    const { isVisible, displayOrder, heading, subheading, maxItems, layoutStyle } = data;

    const res = await db.query(
      `UPDATE homepage_section_settings
       SET is_visible = COALESCE($1, is_visible),
           display_order = COALESCE($2, display_order),
           heading = COALESCE($3, heading),
           subheading = COALESCE($4, subheading),
           max_items = COALESCE($5, max_items),
           layout_style = COALESCE($6, layout_style),
           updated_by = $7,
           updated_at = CURRENT_TIMESTAMP
       WHERE section_key = $8
       RETURNING *`,
      [isVisible, displayOrder, heading, subheading, maxItems, layoutStyle, adminUser.id, sectionKey]
    );

    if (res.rows.length === 0) throw ApiError.notFound('Section setting not found');
    cache.invalidatePrefix('public:');
    return { message: 'Section settings updated', section: res.rows[0] };
  }

  // =========================================================================
  // PUBLIC HOMEPAGE UNIFIED BUNDLE
  // =========================================================================

  /**
   * Fetches unified live dataset for the college homepage
   */
  static async getPublicHomepageBundle() {
    return cache.wrap('public:homepage:bundle', 30_000, async () => {
      const [
        sectionsRes,
        noticesRes,
        newsRes,
        timetablesRes,
        examsRes,
        holidaysRes,
        eventsRes,
        achievementsRes,
        calendarRes,
        toppersRes,
        galleryRes,
        branchesRes,
      ] = await Promise.all([
      db.query(`SELECT * FROM homepage_section_settings WHERE is_visible = TRUE ORDER BY display_order ASC`),
      db.query(`
        SELECT p.*, cn.notice_number, cn.category as notice_category, cn.is_urgent as notice_is_urgent
        FROM college_publications p
        JOIN college_notices cn ON cn.publication_id = p.id
        WHERE p.status = 'published'
        ORDER BY cn.is_urgent DESC, p.is_pinned DESC, p.publish_at DESC
        LIMIT 6
      `),
      db.query(`
        SELECT p.*, cna.read_time, cna.category as news_category, cna.tags as news_tags
        FROM college_publications p
        JOIN college_news_articles cna ON cna.publication_id = p.id
        WHERE p.status = 'published'
        ORDER BY p.is_featured DESC, p.publish_at DESC
        LIMIT 6
      `),
      db.query(`
        SELECT p.* 
        FROM college_publications p
        WHERE p.content_type = 'timetable' AND p.status = 'published'
        ORDER BY p.priority DESC, p.publish_at DESC
        LIMIT 4
      `),
      db.query(`
        SELECT p.* 
        FROM college_publications p
        WHERE p.content_type = 'exam' AND p.status = 'published'
        ORDER BY p.priority DESC, p.publish_at DESC
        LIMIT 4
      `),
      db.query(`
        SELECT p.*, ch.holiday_name, ch.start_date, ch.end_date, ch.total_days, ch.holiday_type, ch.applies_to
        FROM college_publications p
        JOIN college_holidays ch ON ch.publication_id = p.id
        WHERE p.status = 'published'
        ORDER BY ch.start_date ASC
        LIMIT 6
      `),
      db.query(`
        SELECT p.*, ce.event_title, ce.start_datetime, ce.end_datetime, ce.venue, ce.organizer
        FROM college_publications p
        JOIN college_events ce ON ce.publication_id = p.id
        WHERE p.status = 'published'
        ORDER BY ce.start_datetime ASC
        LIMIT 4
      `),
      db.query(`
        SELECT p.*, ca.recipient_name, ca.achievement_title, ca.category as achieve_category, ca.rank_or_score, ca.photo_url
        FROM college_publications p
        JOIN college_achievements ca ON ca.publication_id = p.id
        WHERE p.status = 'published'
        ORDER BY p.priority DESC, p.publish_at DESC
        LIMIT 4
      `),
      db.query(`
        SELECT * FROM college_calendar_events ORDER BY date_from ASC LIMIT 6
      `),
      db.query(`
        SELECT * FROM academic_toppers WHERE is_published = TRUE AND is_archived = FALSE
        ORDER BY percentage DESC NULLS LAST, created_at DESC LIMIT 12
      `).catch(() => ({ rows: [] })),
      db.query(`
        SELECT * FROM media_assets WHERE is_published = TRUE
        ORDER BY created_at DESC LIMIT 16
      `).catch(() => ({ rows: [] })),
      db.query(`
        SELECT id, code, name, description, seat_capacity, duration_years
        FROM branches WHERE is_deleted = FALSE AND is_active = TRUE AND COALESCE(show_on_website, TRUE) = TRUE
        ORDER BY id ASC
      `).catch(() => ({ rows: [] })),
    ]);

    return {
      sections: sectionsRes.rows,
      notices: noticesRes.rows,
      news: newsRes.rows,
      timetables: timetablesRes.rows,
      exams: examsRes.rows,
      holidays: holidaysRes.rows,
      events: eventsRes.rows,
      achievements: achievementsRes.rows,
      calendar: calendarRes.rows,
      toppers: toppersRes.rows,
      gallery: galleryRes.rows,
      branches: branchesRes.rows,
    };
    });
  }
}
