import crypto from 'crypto';
import { db, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { sanitizePlainText, sanitizeSafeUrl } from '../utils/htmlSanitizer.js';
import { cache } from '../utils/cache.js';

export const ALLOWED_CATEGORIES = [
  'General News',
  'Circular',
  'Examination',
  'Results',
  'Admission',
  'Academic',
  'Events',
  'Holiday',
  'Emergency',
  'Sports',
  'Achievement',
  'Important Notice',
];

export const ALLOWED_PRIORITIES = ['Normal', 'Important', 'Urgent', 'Emergency'];

export const ALLOWED_PLACEMENTS = [
  'above_navigation',
  'below_navigation',
  'below_hero',
  'between_stats_and_intro',
  'between_programs_and_facilities',
  'before_achievements',
  'before_admission_cta',
  'above_footer',
];

export const ALLOWED_DISPLAY_TYPES = [
  'ticker',
  'static_bar',
  'breaking_banner',
  'compact_strip',
  'featured_card',
  'carousel',
  'recent_list',
];

const PUBLIC_ELIGIBLE_CIRCULAR_AUDIENCES = new Set(['all', 'students', 'parents', 'students_parents', 'public']);

function slugifyTitle(title) {
  const base = String(title || 'update')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 75);
  return `${base || 'update'}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
}

function resolveActor(actor) {
  return {
    id: actor?.userId || actor?.id || null,
    name: actor?.name || actor?.email || 'Chairman CMS',
    role: String(actor?.role || 'chairman').toLowerCase(),
  };
}

function assertNoPrivateMarksOrPII(text) {
  const lower = String(text || '').toLowerCase();
  if (
    /\broll\s*(no|number)\s*[:#-]?\s*[a-z0-9]{4,}/i.test(lower) ||
    /\bhall\s*ticket\s*[:#-]?\s*[a-z0-9]{4,}/i.test(lower)
  ) {
    throw ApiError.badRequest(
      'Public homepage updates must never contain individual student roll numbers or hall ticket numbers.',
      'PRIVATE_STUDENT_DATA_BLOCKED'
    );
  }
}

function sanitizeAnonymousSessionId(rawId) {
  const cleaned = String(rawId || 'anon').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleaned) return 'anon';
  return crypto.createHash('sha256').update(cleaned).digest('hex').slice(0, 32);
}

// =========================================================================
// 1. SELECTIVE CACHE & VERSIONING SERVICE
// =========================================================================
export class HomepageUpdateCacheService {
  static async bumpVersion(scope = 'updates') {
    try {
      let col = 'updates_content_version';
      if (scope === 'bootstrap') col = 'bootstrap_content_version';
      else if (scope === 'theme') col = 'theme_content_version';

      if (scope === 'all') {
        await db.query(`
          UPDATE college_settings
          SET updates_content_version = updates_content_version + 1,
              bootstrap_content_version = bootstrap_content_version + 1,
              theme_content_version = theme_content_version + 1
        `);
        cache.invalidatePrefix('public:');
      } else {
        await db.query(`UPDATE college_settings SET ${col} = ${col} + 1`);
        if (scope === 'updates') {
          cache.del('public:homepage:updates');
          cache.del('public:homepage:bundle');
          cache.del('public_homepage_bundle');
          cache.invalidatePrefix('public:homepage:updates:');
          cache.invalidatePrefix('public:homepage:update:');
        } else if (scope === 'bootstrap') {
          cache.del('public:cms:bootstrap');
          cache.del('public_cms_bootstrap');
        } else if (scope === 'theme') {
          cache.del('public:cms:bootstrap');
          cache.del('public:cms:theme');
          cache.del('public_cms_bootstrap');
        }
      }
      cache.del('public:cache:versions');
    } catch {
      // Non-blocking cache version bump
    }
  }

  static async getCacheVersions() {
    return cache.wrap('public:cache:versions', 5000, async () => {
      const res = await db.query(
        `SELECT COALESCE(updates_content_version, 1)::bigint AS updates_version,
                COALESCE(bootstrap_content_version, 1)::bigint AS bootstrap_version,
                COALESCE(theme_content_version, 1)::bigint AS theme_version,
                COALESCE(seo_content_version, 1)::bigint AS seo_version
         FROM college_settings ORDER BY id ASC LIMIT 1`
      );
      const row = res.rows[0] || { updates_version: 1, bootstrap_version: 1, theme_version: 1, seo_version: 1 };
      return {
        updatesVersion: Number(row.updates_version),
        bootstrapVersion: Number(row.bootstrap_version),
        themeVersion: Number(row.theme_version),
        seoVersion: Number(row.seo_version),
        combinedVersion: `${row.bootstrap_version}.${row.updates_version}.${row.theme_version}.${row.seo_version}`,
      };
    });
  }

  static sendCachedPublicJson(req, res, { scope = 'updates', version = '1', data, message = 'OK', maxAge = 30, swr = 120 }) {
    const hash = crypto
      .createHash('sha1')
      .update(JSON.stringify(data || {}))
      .digest('hex')
      .slice(0, 12);
    const etag = `W/"${scope}-v${version}-${hash}"`;

    res.setHeader('ETag', etag);
    res.setHeader('X-Content-Version', String(version));
    res.setHeader('Cache-Control', `public, max-age=${maxAge}, stale-while-revalidate=${swr}`);
    res.setHeader('Vary', 'Accept-Encoding');

    const ifNoneMatch = req.headers['if-none-match'];
    if (ifNoneMatch && ifNoneMatch === etag) {
      return res.status(304).end();
    }

    return res.status(200).json({
      success: true,
      message,
      data,
      cache: { version: String(version), etag, scope },
      requestId: req.requestId,
    });
  }
}

// =========================================================================
// 2. SCHEDULING & AUTO-EXPIRY SERVICE
// =========================================================================
let lastScheduleSweepMs = 0;
let schedulerHandle = null;

export class HomepageUpdateSchedulingService {
  static async runDueTransitions({ throttle = true } = {}) {
    const now = Date.now();
    if (throttle && now - lastScheduleSweepMs < 15000) {
      return { promoted: 0, expired: 0 };
    }
    lastScheduleSweepMs = now;

    let promoted = 0;
    let expired = 0;
    try {
      const pubRes = await db.query(
        `UPDATE website_homepage_updates
         SET publication_status = 'published',
             published_at = COALESCE(published_at, scheduled_at, CURRENT_TIMESTAMP),
             updated_at = CURRENT_TIMESTAMP
         WHERE publication_status = 'scheduled'
           AND scheduled_at IS NOT NULL
           AND scheduled_at <= CURRENT_TIMESTAMP
         RETURNING id, title`
      );
      promoted = pubRes.rows.length;
      for (const r of pubRes.rows) {
        await db.query(
          `INSERT INTO website_homepage_update_history (update_id, action, previous_values, new_values, changed_by_name)
           VALUES ($1, 'AUTO_SCHEDULE_PUBLISH', '{"publication_status":"scheduled"}'::jsonb, '{"publication_status":"published"}'::jsonb, 'Scheduler')`,
          [r.id]
        ).catch(() => {});
      }

      const expRes = await db.query(
        `UPDATE website_homepage_updates
         SET publication_status = 'expired',
             updated_at = CURRENT_TIMESTAMP
         WHERE publication_status = 'published'
           AND expires_at IS NOT NULL
           AND expires_at <= CURRENT_TIMESTAMP
         RETURNING id, title`
      );
      expired = expRes.rows.length;
      for (const r of expRes.rows) {
        await db.query(
          `INSERT INTO website_homepage_update_history (update_id, action, previous_values, new_values, changed_by_name)
           VALUES ($1, 'AUTO_EXPIRE', '{"publication_status":"published"}'::jsonb, '{"publication_status":"expired"}'::jsonb, 'Scheduler')`,
          [r.id]
        ).catch(() => {});
      }

      if (promoted > 0 || expired > 0) {
        await HomepageUpdateCacheService.bumpVersion('updates');
      }
    } catch {
      // Non-fatal background sweep
    }

    return { promoted, expired };
  }

  static startScheduler(intervalMs = 60_000) {
    if (schedulerHandle) return schedulerHandle;
    schedulerHandle = setInterval(() => {
      this.runDueTransitions({ throttle: false }).catch(() => {});
    }, intervalMs);
    if (typeof schedulerHandle.unref === 'function') schedulerHandle.unref();
    return schedulerHandle;
  }

  static stopScheduler() {
    if (schedulerHandle) {
      clearInterval(schedulerHandle);
      schedulerHandle = null;
    }
  }
}

// =========================================================================
// 3. PLACEMENT & TICKER APPEARANCE SERVICE
// =========================================================================
export class HomepageUpdatePlacementService {
  static async getSettings() {
    return cache.wrap('public:homepage:update-settings', 60_000, async () => {
      const res = await db.query(
        `SELECT * FROM website_homepage_update_settings WHERE configuration_id = 'default' LIMIT 1`
      );
      if (res.rows.length > 0) return res.rows[0];
      return {
        configuration_id: 'default',
        display_type: 'ticker',
        placement: 'below_hero',
        is_enabled: true,
        scrolling_enabled: true,
        scrolling_speed: 32,
        pause_on_hover: true,
        maximum_items: 12,
        show_date: true,
        show_category: true,
        show_action_button: true,
        section_title: 'Live Campus Updates & Notices',
        container_width: '1280px',
        bar_height: 'normal',
        background_color: '#183B56',
        text_color: '#FFFFFF',
        accent_color: '#60A5FA',
        font_size: 'sm',
        auto_publish_marks_updates: false,
        auto_publish_circular_updates: true,
        auto_publish_exam_schedule_updates: true,
        auto_publish_admission_updates: true,
        auto_publish_event_updates: true,
        auto_publish_holiday_updates: true,
        allowed_categories: ALLOWED_CATEGORIES,
        configuration: {},
      };
    });
  }

  static async updateSettings(payload = {}, actor = null) {
    const a = resolveActor(actor);
    if (payload.display_type && !ALLOWED_DISPLAY_TYPES.includes(payload.display_type)) {
      throw ApiError.badRequest(`Invalid display_type "${payload.display_type}"`);
    }
    if (payload.placement && !ALLOWED_PLACEMENTS.includes(payload.placement)) {
      throw ApiError.badRequest(`Invalid placement "${payload.placement}"`);
    }

    const res = await db.query(
      `UPDATE website_homepage_update_settings
       SET display_type = COALESCE($1, display_type),
           placement = COALESCE($2, placement),
           is_enabled = COALESCE($3, is_enabled),
           scrolling_enabled = COALESCE($4, scrolling_enabled),
           scrolling_speed = COALESCE($5, scrolling_speed),
           pause_on_hover = COALESCE($6, pause_on_hover),
           maximum_items = COALESCE($7, maximum_items),
           show_date = COALESCE($8, show_date),
           show_category = COALESCE($9, show_category),
           show_action_button = COALESCE($10, show_action_button),
           section_title = COALESCE($11, section_title),
           container_width = COALESCE($12, container_width),
           bar_height = COALESCE($13, bar_height),
           background_color = COALESCE($14, background_color),
           text_color = COALESCE($15, text_color),
           accent_color = COALESCE($16, accent_color),
           font_size = COALESCE($17, font_size),
           auto_publish_marks_updates = COALESCE($18, auto_publish_marks_updates),
           auto_publish_circular_updates = COALESCE($19, auto_publish_circular_updates),
           auto_publish_exam_schedule_updates = COALESCE($20, auto_publish_exam_schedule_updates),
           auto_publish_admission_updates = COALESCE($21, auto_publish_admission_updates),
           auto_publish_event_updates = COALESCE($22, auto_publish_event_updates),
           auto_publish_holiday_updates = COALESCE($23, auto_publish_holiday_updates),
           allowed_categories = COALESCE($24, allowed_categories),
           configuration = COALESCE($25, configuration),
           updated_by = $26,
           updated_at = CURRENT_TIMESTAMP
       WHERE configuration_id = 'default'
       RETURNING *`,
      [
        payload.display_type || null,
        payload.placement || null,
        payload.is_enabled !== undefined ? Boolean(payload.is_enabled) : null,
        payload.scrolling_enabled !== undefined ? Boolean(payload.scrolling_enabled) : null,
        payload.scrolling_speed !== undefined ? Math.min(120, Math.max(8, Number(payload.scrolling_speed))) : null,
        payload.pause_on_hover !== undefined ? Boolean(payload.pause_on_hover) : null,
        payload.maximum_items !== undefined ? Math.min(40, Math.max(1, Number(payload.maximum_items))) : null,
        payload.show_date !== undefined ? Boolean(payload.show_date) : null,
        payload.show_category !== undefined ? Boolean(payload.show_category) : null,
        payload.show_action_button !== undefined ? Boolean(payload.show_action_button) : null,
        payload.section_title !== undefined ? sanitizePlainText(payload.section_title) : null,
        payload.container_width !== undefined ? sanitizePlainText(payload.container_width) : null,
        payload.bar_height !== undefined ? sanitizePlainText(payload.bar_height) : null,
        payload.background_color !== undefined ? sanitizePlainText(payload.background_color) : null,
        payload.text_color !== undefined ? sanitizePlainText(payload.text_color) : null,
        payload.accent_color !== undefined ? sanitizePlainText(payload.accent_color) : null,
        payload.font_size !== undefined ? sanitizePlainText(payload.font_size) : null,
        payload.auto_publish_marks_updates !== undefined ? Boolean(payload.auto_publish_marks_updates) : null,
        payload.auto_publish_circular_updates !== undefined ? Boolean(payload.auto_publish_circular_updates) : null,
        payload.auto_publish_exam_schedule_updates !== undefined ? Boolean(payload.auto_publish_exam_schedule_updates) : null,
        payload.auto_publish_admission_updates !== undefined ? Boolean(payload.auto_publish_admission_updates) : null,
        payload.auto_publish_event_updates !== undefined ? Boolean(payload.auto_publish_event_updates) : null,
        payload.auto_publish_holiday_updates !== undefined ? Boolean(payload.auto_publish_holiday_updates) : null,
        Array.isArray(payload.allowed_categories) ? JSON.stringify(payload.allowed_categories) : null,
        payload.configuration ? JSON.stringify(payload.configuration) : null,
        a.id,
      ]
    );

    cache.del('public:homepage:update-settings');
    await HomepageUpdateCacheService.bumpVersion('updates');
    await HomepageUpdateCacheService.bumpVersion('bootstrap');

    return res.rows[0];
  }
}

// =========================================================================
// 4. PUBLICATION LIFECYCLE & OPTIONAL NOTIFICATION DISTRIBUTION
// =========================================================================
export class HomepagePublicationService {
  static async recordHistory(clientOrDb, { updateId, action, previousValues = null, newValues = null, actor = null }) {
    const a = resolveActor(actor);
    await clientOrDb.query(
      `INSERT INTO website_homepage_update_history (update_id, action, previous_values, new_values, changed_by, changed_by_name)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        updateId,
        action,
        previousValues ? JSON.stringify(previousValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        a.id,
        a.name,
      ]
    );
  }

  static async maybeDispatchNotifications(update, actor) {
    // Only sends in-app notifications when Chairman explicitly opted in and target audience is non-empty
    const a = resolveActor(actor);
    if (!['chairman', 'super_admin'].includes(a.role)) {
      throw ApiError.forbidden('Only the Chairman may dispatch institution-wide notifications from homepage updates.');
    }
    const usersRes = await db.query(
      `SELECT DISTINCT u.id FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.is_active = TRUE AND COALESCE(u.is_deleted, FALSE) = FALSE
         AND LOWER(r.name) IN ('student', 'parent', 'faculty')
       LIMIT 350`
    );
    for (const u of usersRes.rows) {
      await db.query(
        `INSERT INTO notifications (user_id, title, message, notification_type, idempotency_key, related_entity_type, related_entity_id, action_url)
         VALUES ($1, $2, $3, 'ANNOUNCEMENT', $4, 'website_homepage_update', $5, $6)
         ON CONFLICT (idempotency_key, user_id) WHERE idempotency_key IS NOT NULL DO NOTHING`,
        [
          u.id,
          update.title,
          update.short_description || update.title,
          `whu-notify:${update.id}:${update.updated_at?.toISOString?.() || Date.now()}`,
          update.id,
          update.destination || '/announcements',
        ]
      ).catch(() => {});
    }
    return { dispatchedCount: usersRes.rows.length };
  }

  static async transitionStatus(id, { status, scheduledAt = null, expiresAt = null, sendNotifications = false }, actor) {
    const a = resolveActor(actor);
    return withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM website_homepage_updates WHERE id = $1 FOR UPDATE`, [id]);
      if (curRes.rows.length === 0) throw ApiError.notFound('Homepage update not found');
      const cur = curRes.rows[0];

      if (cur.priority === 'Emergency' && status === 'published' && !['chairman', 'super_admin'].includes(a.role)) {
        throw ApiError.forbidden('Publishing Emergency notices requires Chairman authority.', 'EMERGENCY_AUTH_REQUIRED');
      }

      if (cur.source_module === 'communication' && cur.source_entity_type === 'official_circular' && status === 'published') {
        const cir = (await client.query(`SELECT status, target_audience FROM official_circulars WHERE id::text = $1`, [cur.source_entity_id])).rows[0];
        if (cir) {
          if (cir.status !== 'published' && cir.status !== 'approved') {
            throw ApiError.badRequest('Source circular is not approved/published.', 'SOURCE_NOT_PUBLISHED');
          }
          if (!PUBLIC_ELIGIBLE_CIRCULAR_AUDIENCES.has(String(cir.target_audience || '').toLowerCase())) {
            throw ApiError.forbidden('Confidential / internal circular cannot be published to the public homepage.', 'CONFIDENTIAL_CIRCULAR_BLOCKED');
          }
        }
      }

      if (cur.source_module === 'examinations' && cur.source_entity_type === 'examination_results' && status === 'published') {
        const ex = (await client.query(`SELECT results_published, is_published FROM examinations WHERE id::text = $1`, [cur.source_entity_id])).rows[0];
        if (ex && (!ex.results_published || !ex.is_published)) {
          throw ApiError.badRequest('Linked examination results are not yet published.', 'RESULTS_NOT_PUBLISHED');
        }
      }

      const updRes = await client.query(
        `UPDATE website_homepage_updates
         SET publication_status = $2::text,
             published_at = CASE WHEN $2::text = 'published' THEN COALESCE($3::timestamptz, published_at, CURRENT_TIMESTAMP) ELSE published_at END,
             scheduled_at = CASE WHEN $2::text = 'scheduled' THEN COALESCE($4::timestamptz, scheduled_at) ELSE scheduled_at END,
             expires_at = COALESCE($5::timestamptz, expires_at),
             approved_by = CASE WHEN $2::text = 'published' THEN COALESCE(approved_by, $6::uuid) ELSE approved_by END,
             approved_at = CASE WHEN $2::text = 'published' THEN COALESCE(approved_at, CURRENT_TIMESTAMP) ELSE approved_at END,
             updated_by = $6::uuid,
             updated_by_name = $7,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1::uuid
         RETURNING *`,
        [id, status, null, scheduledAt || null, expiresAt || null, a.id, a.name]
      );

      await this.recordHistory(client, {
        updateId: id,
        action: `STATUS_${status.toUpperCase()}`,
        previousValues: { publication_status: cur.publication_status, scheduled_at: cur.scheduled_at, expires_at: cur.expires_at },
        newValues: { publication_status: updRes.rows[0].publication_status, scheduled_at: updRes.rows[0].scheduled_at, expires_at: updRes.rows[0].expires_at },
        actor: a,
      });

      await HomepageUpdateCacheService.bumpVersion('updates');
      const updated = updRes.rows[0];

      if (sendNotifications && status === 'published') {
        await this.maybeDispatchNotifications(updated, a);
      }

      return updated;
    });
  }
}

// =========================================================================
// 5. IDEMPOTENT SOURCE MODULE EVENT LISTENER
// =========================================================================
export class HomepageSourceEventListener {
  static async upsertSourceUpdate({
    sourceModule,
    sourceEntityType,
    sourceEntityId,
    title,
    shortDescription,
    content = null,
    category,
    priority = 'Normal',
    destinationType = 'modal',
    destination = null,
    actionButtonText = 'View Details',
    attachmentUrl = null,
    audienceType = 'public',
    publicationStatus = 'draft',
    publishedAt = null,
    expiresAt = null,
    actor = null,
  }) {
    const a = resolveActor(actor);
    const cleanTitle = sanitizePlainText(title);
    const cleanShort = sanitizePlainText(shortDescription || '');
    assertNoPrivateMarksOrPII(`${cleanTitle} ${cleanShort} ${content || ''}`);

    const slug = slugifyTitle(cleanTitle);

    const res = await db.query(
      `INSERT INTO website_homepage_updates (
         title, slug, short_description, content, category, priority,
         source_module, source_entity_type, source_entity_id,
         destination_type, destination, action_button_text, attachment_url,
         audience_type, publication_status, published_at, expires_at,
         created_by, created_by_name, updated_by, updated_by_name
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$18,$19)
       ON CONFLICT (source_module, source_entity_type, source_entity_id)
         WHERE source_module IS NOT NULL AND source_entity_type IS NOT NULL AND source_entity_id IS NOT NULL
       DO UPDATE SET
         title = EXCLUDED.title,
         short_description = EXCLUDED.short_description,
         content = COALESCE(EXCLUDED.content, website_homepage_updates.content),
         category = EXCLUDED.category,
         destination_type = EXCLUDED.destination_type,
         destination = EXCLUDED.destination,
         attachment_url = COALESCE(EXCLUDED.attachment_url, website_homepage_updates.attachment_url),
         audience_type = EXCLUDED.audience_type,
         updated_by = EXCLUDED.updated_by,
         updated_by_name = EXCLUDED.updated_by_name,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        cleanTitle,
        slug,
        cleanShort,
        content ? sanitizePlainText(content) : null,
        category,
        priority,
        sourceModule,
        sourceEntityType,
        String(sourceEntityId),
        destinationType,
        destination ? sanitizeSafeUrl(destination) : null,
        sanitizePlainText(actionButtonText || 'View Details'),
        attachmentUrl ? sanitizeSafeUrl(attachmentUrl) : null,
        audienceType,
        publicationStatus,
        publicationStatus === 'published' ? publishedAt || new Date() : publishedAt,
        expiresAt || null,
        a.id,
        a.name,
      ]
    );

    const row = res.rows[0];
    await HomepagePublicationService.recordHistory(db, {
      updateId: row.id,
      action: 'SOURCE_EVENT_SYNC',
      newValues: { sourceModule, sourceEntityType, sourceEntityId: String(sourceEntityId), publication_status: row.publication_status },
      actor: a,
    }).catch(() => {});

    if (row.publication_status === 'published') {
      await HomepageUpdateCacheService.bumpVersion('updates');
    }
    return row;
  }

  // Hook 1: Examination Results Published (strictly excludes student marks/PII)
  static async onExaminationResultsPublished(examination, actor = null) {
    if (!examination || !examination.id || !examination.results_published || !examination.is_published) {
      return null;
    }
    const settings = await HomepageUpdatePlacementService.getSettings();
    const status = settings.auto_publish_marks_updates ? 'published' : 'draft';
    return this.upsertSourceUpdate({
      sourceModule: 'examinations',
      sourceEntityType: 'examination_results',
      sourceEntityId: String(examination.id),
      title: `${examination.title} Results Released`,
      shortDescription: `Official examination results for ${examination.title} have been published. Authenticated students and parents may log in to view individual marks and official scorecards.`,
      category: 'Results',
      priority: 'Important',
      destinationType: 'login',
      destination: '/login?role=student&redirect=/dashboard/student/marks',
      actionButtonText: 'Student Result Portal',
      audienceType: 'public',
      publicationStatus: status,
      publishedAt: examination.published_at || new Date(),
      actor,
    });
  }

  // Hook 2: Examination Schedule / Timetable Published
  static async onExaminationSchedulePublished(examination, actor = null) {
    if (!examination || !examination.id || !examination.schedule_published) return null;
    const settings = await HomepageUpdatePlacementService.getSettings();
    const status = settings.auto_publish_exam_schedule_updates ? 'published' : 'draft';
    return this.upsertSourceUpdate({
      sourceModule: 'examinations',
      sourceEntityType: 'examination_schedule',
      sourceEntityId: String(examination.id),
      title: `${examination.title} Timetable Published`,
      shortDescription: `Official examination timetable and schedule dates for ${examination.title} are now available.`,
      category: 'Examination',
      priority: 'Important',
      destinationType: 'login',
      destination: '/login?role=student&redirect=/dashboard/student/exams',
      actionButtonText: 'View Schedule',
      audienceType: 'public',
      publicationStatus: status,
      publishedAt: new Date(),
      actor,
    });
  }

  // Hook 3: Circular Published (Respects audience visibility & excludes confidential internal circulars)
  static async onCircularPublished(circular, actor = null) {
    if (!circular || !circular.id) return null;
    if (circular.status !== 'published') return null;

    const audience = String(circular.target_audience || 'all').toLowerCase();
    const isPublicEligible = PUBLIC_ELIGIBLE_CIRCULAR_AUDIENCES.has(audience);
    if (!isPublicEligible) {
      // If previously queued and audience narrowed to confidential/internal, mark archived
      await db.query(
        `UPDATE website_homepage_updates
         SET publication_status = 'archived', audience_type = 'internal', updated_at = CURRENT_TIMESTAMP
         WHERE source_module = 'communication' AND source_entity_type = 'official_circular' AND source_entity_id = $1`,
        [String(circular.id)]
      );
      await HomepageUpdateCacheService.bumpVersion('updates');
      return null;
    }

    const settings = await HomepageUpdatePlacementService.getSettings();
    const status = settings.auto_publish_circular_updates ? 'published' : 'draft';
    return this.upsertSourceUpdate({
      sourceModule: 'communication',
      sourceEntityType: 'official_circular',
      sourceEntityId: String(circular.id),
      title: `${circular.title} (${circular.circular_number})`,
      shortDescription: circular.description ? String(circular.description).slice(0, 220) : `Official circular issued under ${circular.category || 'General'}.`,
      content: circular.description || null,
      category: 'Circular',
      priority: String(circular.category || '').toLowerCase() === 'emergency' ? 'Urgent' : 'Important',
      destinationType: circular.attachment_url ? 'document' : 'internal',
      destination: circular.attachment_url || '/announcements',
      attachmentUrl: circular.attachment_url || null,
      actionButtonText: circular.attachment_url ? 'Download Circular' : 'Read Circular',
      audienceType: 'public',
      publicationStatus: status,
      publishedAt: circular.published_at || new Date(),
      expiresAt: circular.expiry_date || null,
      actor,
    });
  }

  // Hook 4: Admission Campaign Published
  static async onAdmissionCampaignPublished(campaign, actor = null) {
    if (!campaign || !campaign.id) return null;
    const settings = await HomepageUpdatePlacementService.getSettings();
    const status = settings.auto_publish_admission_updates ? 'published' : 'draft';
    return this.upsertSourceUpdate({
      sourceModule: 'admissions',
      sourceEntityType: 'admission_campaign',
      sourceEntityId: String(campaign.id),
      title: campaign.title || 'Admissions Open — Apply Online',
      shortDescription: campaign.description || 'Online applications and prospectus guidelines are open for eligible intermediate streams.',
      category: 'Admission',
      priority: 'Important',
      destinationType: 'internal',
      destination: '/admissions/apply',
      actionButtonText: 'Apply Now',
      audienceType: 'public',
      publicationStatus: status,
      publishedAt: new Date(),
      expiresAt: campaign.end_date || null,
      actor,
    });
  }

  // Hook 5: College Event Published
  static async onEventPublished(event, actor = null) {
    if (!event || !event.id || !['published', 'ongoing'].includes(String(event.status || '').toLowerCase())) return null;
    const settings = await HomepageUpdatePlacementService.getSettings();
    const status = settings.auto_publish_event_updates ? 'published' : 'draft';
    return this.upsertSourceUpdate({
      sourceModule: 'events',
      sourceEntityType: 'college_event',
      sourceEntityId: String(event.id),
      title: event.event_title || event.title,
      shortDescription: event.description || `Campus event scheduled${event.venue ? ` at ${event.venue}` : ''}.`,
      category: 'Events',
      priority: 'Normal',
      destinationType: 'internal',
      destination: '/events',
      actionButtonText: 'Event Details',
      audienceType: 'public',
      publicationStatus: status,
      publishedAt: event.published_at || new Date(),
      actor,
    });
  }

  // Hook 6: Academic Calendar Holiday Published
  static async onHolidayCreated(holiday, actor = null) {
    if (!holiday || !holiday.id) return null;
    const settings = await HomepageUpdatePlacementService.getSettings();
    const status = settings.auto_publish_holiday_updates ? 'published' : 'draft';
    return this.upsertSourceUpdate({
      sourceModule: 'academic_calendar',
      sourceEntityType: 'holiday',
      sourceEntityId: String(holiday.id),
      title: `Holiday Notice: ${holiday.holiday_name || holiday.title}`,
      shortDescription: `Institutional holiday observed (${holiday.holiday_type || 'Academic Calendar'}) starting ${holiday.start_date || ''}.`,
      category: 'Holiday',
      priority: 'Normal',
      destinationType: 'internal',
      destination: '/announcements',
      actionButtonText: 'Calendar Notice',
      audienceType: 'public',
      publicationStatus: status,
      publishedAt: new Date(),
      expiresAt: holiday.end_date || null,
      actor,
    });
  }

  // Sync / back-populate eligible published records from source modules idempotently
  static async syncAllEligibleSources(actor = null) {
    const synced = [];

    const [examsRes, schedRes, cirRes] = await Promise.all([
      db.query(`SELECT * FROM examinations WHERE results_published = TRUE AND is_published = TRUE ORDER BY published_at DESC NULLS LAST LIMIT 10`).catch(() => ({ rows: [] })),
      db.query(`SELECT * FROM examinations WHERE schedule_published = TRUE ORDER BY updated_at DESC NULLS LAST LIMIT 10`).catch(() => ({ rows: [] })),
      db.query(`SELECT * FROM official_circulars WHERE status = 'published' ORDER BY published_at DESC NULLS LAST LIMIT 15`).catch(() => ({ rows: [] })),
    ]);

    for (const ex of examsRes.rows) {
      const r = await this.onExaminationResultsPublished(ex, actor).catch(() => null);
      if (r) synced.push(r.id);
    }
    for (const ex of schedRes.rows) {
      const r = await this.onExaminationSchedulePublished(ex, actor).catch(() => null);
      if (r) synced.push(r.id);
    }
    for (const cir of cirRes.rows) {
      const r = await this.onCircularPublished(cir, actor).catch(() => null);
      if (r) synced.push(r.id);
    }

    return { syncedCount: synced.length };
  }
}

// =========================================================================
// 6. PRIVACY-PRESERVING ANALYTICS SERVICE
// =========================================================================
export class HomepageUpdateAnalyticsService {
  static async recordImpression(updateId, anonymousSessionId) {
    const anon = sanitizeAnonymousSessionId(anonymousSessionId);
    await db.query(
      `INSERT INTO website_homepage_update_impressions (update_id, anonymous_session_id)
       SELECT $1, $2
       WHERE EXISTS (SELECT 1 FROM website_homepage_updates WHERE id = $1 AND publication_status = 'published')`,
      [updateId, anon]
    );
    return { recorded: true };
  }

  static async recordClick(updateId, anonymousSessionId) {
    const anon = sanitizeAnonymousSessionId(anonymousSessionId);
    await db.query(
      `INSERT INTO website_homepage_update_clicks (update_id, anonymous_session_id)
       SELECT $1, $2
       WHERE EXISTS (SELECT 1 FROM website_homepage_updates WHERE id = $1 AND publication_status = 'published')`,
      [updateId, anon]
    );
    return { recorded: true };
  }

  static async getAnalyticsSummary() {
    const [totals, topUpdates, byCategory] = await Promise.all([
      db.query(`
        SELECT
          (SELECT COUNT(*)::int FROM website_homepage_update_impressions WHERE viewed_at >= NOW() - INTERVAL '30 days') AS impressions_30d,
          (SELECT COUNT(*)::int FROM website_homepage_update_clicks WHERE clicked_at >= NOW() - INTERVAL '30 days') AS clicks_30d,
          (SELECT COUNT(DISTINCT anonymous_session_id)::int FROM website_homepage_update_impressions WHERE viewed_at >= NOW() - INTERVAL '30 days') AS unique_sessions_30d
      `),
      db.query(`
        SELECT u.id, u.title, u.category, u.priority, u.publication_status, u.published_at,
               (SELECT COUNT(*)::int FROM website_homepage_update_impressions i WHERE i.update_id = u.id) AS impressions,
               (SELECT COUNT(*)::int FROM website_homepage_update_clicks c WHERE c.update_id = u.id) AS clicks
        FROM website_homepage_updates u
        ORDER BY clicks DESC, impressions DESC, u.created_at DESC
        LIMIT 25
      `),
      db.query(`
        SELECT category,
               COUNT(*)::int AS update_count,
               COUNT(*) FILTER (WHERE publication_status = 'published')::int AS published_count
        FROM website_homepage_updates
        GROUP BY category
        ORDER BY update_count DESC
      `),
    ]);

    return {
      totals: totals.rows[0] || { impressions_30d: 0, clicks_30d: 0, unique_sessions_30d: 0 },
      topUpdates: topUpdates.rows,
      byCategory: byCategory.rows,
    };
  }
}

// =========================================================================
// 7. CORE HOMEPAGE UPDATE CRUD & PUBLIC QUERY SERVICE
// =========================================================================
export class HomepageUpdateService {
  static async listPublicUpdates({ category = null, limit = null } = {}) {
    await HomepageUpdateSchedulingService.runDueTransitions({ throttle: true });
    const cacheKey = category ? `public:homepage:updates:cat:${category.toLowerCase()}` : 'public:homepage:updates';

    return cache.wrap(cacheKey, 30_000, async () => {
      const settings = await HomepageUpdatePlacementService.getSettings();
      const maxItems = Math.min(40, Number(limit) || Number(settings.maximum_items) || 12);

      const params = ['published', 'public'];
      const conds = [
        `u.publication_status = $1`,
        `u.is_visible = TRUE`,
        `u.audience_type = $2`,
        `(u.published_at IS NULL OR u.published_at <= CURRENT_TIMESTAMP)`,
        `(u.expires_at IS NULL OR u.expires_at > CURRENT_TIMESTAMP)`,
      ];

      if (category && category !== 'all') {
        params.push(category);
        conds.push(`LOWER(u.category) = LOWER($${params.length})`);
      }

      params.push(maxItems);

      const res = await db.query(
        `SELECT u.id, u.title, u.slug, u.short_description, u.content, u.category, u.priority,
                u.source_module, u.source_entity_type, u.source_entity_id,
                u.media_asset_id, COALESCE(u.image_url, m.url) AS image_url,
                u.destination_type, u.destination, u.action_button_text, u.attachment_url,
                u.is_featured, u.is_pinned, u.display_order, u.published_at, u.expires_at
         FROM website_homepage_updates u
         LEFT JOIN media_assets m ON m.id = u.media_asset_id AND COALESCE(m.is_deleted, FALSE) = FALSE
         WHERE ${conds.join(' AND ')}
         ORDER BY
           CASE WHEN u.priority = 'Emergency' THEN 0 WHEN u.priority = 'Urgent' THEN 1 WHEN u.priority = 'Important' THEN 2 ELSE 3 END ASC,
           u.is_pinned DESC,
           u.is_featured DESC,
           u.display_order ASC,
           COALESCE(u.published_at, u.created_at) DESC
         LIMIT $${params.length}`,
        params
      );

      return { settings, items: res.rows };
    });
  }

  static async getPublicUpdateBySlugOrId(slugOrId) {
    await HomepageUpdateSchedulingService.runDueTransitions({ throttle: true });
    const res = await db.query(
      `SELECT u.id, u.title, u.slug, u.short_description, u.content, u.category, u.priority,
              u.source_module, u.source_entity_type, u.source_entity_id,
              u.media_asset_id, COALESCE(u.image_url, m.url) AS image_url,
              u.destination_type, u.destination, u.action_button_text, u.attachment_url,
              u.is_featured, u.is_pinned, u.published_at, u.expires_at
       FROM website_homepage_updates u
       LEFT JOIN media_assets m ON m.id = u.media_asset_id AND COALESCE(m.is_deleted, FALSE) = FALSE
       WHERE (u.slug = $1 OR u.id::text = $1)
         AND u.publication_status = 'published'
         AND u.is_visible = TRUE
         AND u.audience_type = 'public'
         AND (u.expires_at IS NULL OR u.expires_at > CURRENT_TIMESTAMP)
       LIMIT 1`,
      [String(slugOrId)]
    );
    if (res.rows.length === 0) throw ApiError.notFound('Published homepage update not found');
    return res.rows[0];
  }

  static async getOverview() {
    await HomepageUpdateSchedulingService.runDueTransitions({ throttle: true });
    const [countsRes, settings, versions, recentHistory] = await Promise.all([
      db.query(`
        SELECT COUNT(*)::int AS total,
               COUNT(*) FILTER (WHERE publication_status = 'published')::int AS published,
               COUNT(*) FILTER (WHERE publication_status = 'draft')::int AS draft,
               COUNT(*) FILTER (WHERE publication_status = 'scheduled')::int AS scheduled,
               COUNT(*) FILTER (WHERE publication_status = 'expired')::int AS expired,
               COUNT(*) FILTER (WHERE publication_status = 'archived')::int AS archived,
               COUNT(*) FILTER (WHERE is_featured = TRUE AND publication_status = 'published')::int AS featured,
               COUNT(*) FILTER (WHERE priority = 'Emergency' AND publication_status = 'published')::int AS emergency,
               COUNT(*) FILTER (WHERE source_module = 'examinations')::int AS exam_updates,
               COUNT(*) FILTER (WHERE category = 'Circular')::int AS circulars
        FROM website_homepage_updates
      `),
      HomepageUpdatePlacementService.getSettings(),
      HomepageUpdateCacheService.getCacheVersions(),
      db.query(`
        SELECT h.*, u.title AS update_title
        FROM website_homepage_update_history h
        LEFT JOIN website_homepage_updates u ON u.id = h.update_id
        ORDER BY h.changed_at DESC
        LIMIT 12
      `),
    ]);
    return {
      stats: countsRes.rows[0] || {},
      settings,
      cacheVersions: versions,
      recentHistory: recentHistory.rows,
    };
  }

  static async listAdminUpdates({
    status = null,
    category = null,
    priority = null,
    sourceModule = null,
    featuredOnly = false,
    search = '',
    page = 1,
    limit = 30,
  } = {}) {
    await HomepageUpdateSchedulingService.runDueTransitions({ throttle: true });

    const params = [];
    const conds = ['1=1'];

    if (status && status !== 'all') {
      params.push(status);
      conds.push(`u.publication_status = $${params.length}`);
    }
    if (category && category !== 'all') {
      params.push(category);
      conds.push(`LOWER(u.category) = LOWER($${params.length})`);
    }
    if (priority && priority !== 'all') {
      params.push(priority);
      conds.push(`LOWER(u.priority) = LOWER($${params.length})`);
    }
    if (sourceModule && sourceModule !== 'all') {
      params.push(sourceModule);
      conds.push(`LOWER(u.source_module) = LOWER($${params.length})`);
    }
    if (featuredOnly === true || featuredOnly === 'true') {
      conds.push(`u.is_featured = TRUE`);
    }
    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      conds.push(`(u.title ILIKE $${params.length} OR COALESCE(u.short_description, '') ILIKE $${params.length})`);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
    const offset = (pageNum - 1) * limitNum;

    const whereSql = conds.join(' AND ');
    const [countRes, rowsRes] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS total FROM website_homepage_updates u WHERE ${whereSql}`, params),
      db.query(
        `SELECT u.*, COALESCE(u.image_url, m.url) AS resolved_image_url
         FROM website_homepage_updates u
         LEFT JOIN media_assets m ON m.id = u.media_asset_id AND COALESCE(m.is_deleted, FALSE) = FALSE
         WHERE ${whereSql}
         ORDER BY u.is_pinned DESC, u.is_featured DESC, u.display_order ASC, u.updated_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limitNum, offset]
      ),
    ]);

    return {
      items: rowsRes.rows,
      pagination: {
        total: countRes.rows[0]?.total || 0,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil((countRes.rows[0]?.total || 0) / limitNum)),
      },
    };
  }

  static async getUpdateById(id) {
    const res = await db.query(
      `SELECT u.*, COALESCE(u.image_url, m.url) AS resolved_image_url
       FROM website_homepage_updates u
       LEFT JOIN media_assets m ON m.id = u.media_asset_id AND COALESCE(m.is_deleted, FALSE) = FALSE
       WHERE u.id = $1 LIMIT 1`,
      [id]
    );
    if (res.rows.length === 0) throw ApiError.notFound('Update record not found');
    const historyRes = await db.query(
      `SELECT * FROM website_homepage_update_history WHERE update_id = $1 ORDER BY changed_at DESC LIMIT 30`,
      [id]
    );
    return { ...res.rows[0], history: historyRes.rows };
  }

  static async createUpdate(payload, actor) {
    const a = resolveActor(actor);
    const cleanTitle = sanitizePlainText(payload.title || '');
    if (!cleanTitle) throw ApiError.badRequest('Update title is required');
    assertNoPrivateMarksOrPII(`${cleanTitle} ${payload.short_description || ''} ${payload.content || ''}`);

    const status = payload.publication_status || 'draft';
    if (payload.priority === 'Emergency' && status === 'published' && !['chairman', 'super_admin'].includes(a.role)) {
      throw ApiError.forbidden('Emergency homepage notices must be published by the Chairman.', 'EMERGENCY_AUTH_REQUIRED');
    }

    const created = await withTransaction(async (client) => {
      const slug = slugifyTitle(cleanTitle);
      const res = await client.query(
        `INSERT INTO website_homepage_updates (
           title, slug, short_description, content, category, priority,
           source_module, media_asset_id, image_url, destination_type, destination,
           action_button_text, attachment_url, audience_type, publication_status,
           is_featured, is_pinned, is_visible, display_order,
           published_at, scheduled_at, expires_at, created_by, created_by_name, updated_by, updated_by_name
         )
         VALUES ($1,$2,$3,$4,$5,$6,'manual',$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$22,$23)
         RETURNING *`,
        [
          cleanTitle,
          slug,
          payload.short_description ? sanitizePlainText(payload.short_description) : '',
          payload.content ? sanitizePlainText(payload.content) : '',
          ALLOWED_CATEGORIES.includes(payload.category) ? payload.category : 'General News',
          ALLOWED_PRIORITIES.includes(payload.priority) ? payload.priority : 'Normal',
          payload.media_asset_id || null,
          payload.image_url ? sanitizeSafeUrl(payload.image_url) : null,
          payload.destination_type || 'modal',
          payload.destination ? sanitizeSafeUrl(payload.destination) : null,
          sanitizePlainText(payload.action_button_text || 'View Details'),
          payload.attachment_url ? sanitizeSafeUrl(payload.attachment_url) : null,
          payload.audience_type || 'public',
          status,
          payload.is_featured === true,
          payload.is_pinned === true,
          payload.is_visible !== false,
          Number(payload.display_order) || 0,
          status === 'published' ? payload.published_at || new Date() : payload.published_at || null,
          payload.scheduled_at || null,
          payload.expires_at || null,
          a.id,
          a.name,
        ]
      );

      await HomepagePublicationService.recordHistory(client, {
        updateId: res.rows[0].id,
        action: 'CREATE_UPDATE',
        newValues: { title: res.rows[0].title, category: res.rows[0].category, publication_status: res.rows[0].publication_status },
        actor: a,
      });
      return res.rows[0];
    });

    if (created.publication_status === 'published') {
      await HomepageUpdateCacheService.bumpVersion('updates');
      if (payload.send_notifications === true) {
        await HomepagePublicationService.maybeDispatchNotifications(created, a);
      }
    }
    return created;
  }

  static async updateUpdate(id, payload, actor) {
    const a = resolveActor(actor);
    if (payload.title || payload.short_description || payload.content) {
      assertNoPrivateMarksOrPII(`${payload.title || ''} ${payload.short_description || ''} ${payload.content || ''}`);
    }

    const updated = await withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM website_homepage_updates WHERE id = $1 FOR UPDATE`, [id]);
      if (curRes.rows.length === 0) throw ApiError.notFound('Homepage update not found');
      const cur = curRes.rows[0];

      const nextPriority = payload.priority || cur.priority;
      const nextStatus = payload.publication_status || cur.publication_status;
      if (nextPriority === 'Emergency' && nextStatus === 'published' && !['chairman', 'super_admin'].includes(a.role)) {
        throw ApiError.forbidden('Publishing Emergency notices requires Chairman authority.', 'EMERGENCY_AUTH_REQUIRED');
      }

      const res = await client.query(
        `UPDATE website_homepage_updates
         SET title = COALESCE($2, title),
             short_description = COALESCE($3, short_description),
             content = COALESCE($4, content),
             category = COALESCE($5, category),
             priority = COALESCE($6, priority),
             media_asset_id = CASE WHEN $7::boolean THEN $8::uuid ELSE media_asset_id END,
             image_url = CASE WHEN $9::boolean THEN $10::text ELSE image_url END,
             destination_type = COALESCE($11, destination_type),
             destination = CASE WHEN $12::boolean THEN $13::text ELSE destination END,
             action_button_text = COALESCE($14, action_button_text),
             attachment_url = CASE WHEN $15::boolean THEN $16::text ELSE attachment_url END,
             audience_type = COALESCE($17, audience_type),
             publication_status = COALESCE($18, publication_status),
             is_featured = COALESCE($19, is_featured),
             is_pinned = COALESCE($20, is_pinned),
             is_visible = COALESCE($21, is_visible),
             display_order = COALESCE($22, display_order),
             published_at = COALESCE($23::timestamptz, published_at),
             scheduled_at = CASE WHEN $24::boolean THEN $25::timestamptz ELSE scheduled_at END,
             expires_at = CASE WHEN $26::boolean THEN $27::timestamptz ELSE expires_at END,
             updated_by = $28,
             updated_by_name = $29,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [
          id,
          payload.title !== undefined ? sanitizePlainText(payload.title) : null,
          payload.short_description !== undefined ? sanitizePlainText(payload.short_description) : null,
          payload.content !== undefined ? sanitizePlainText(payload.content) : null,
          payload.category && ALLOWED_CATEGORIES.includes(payload.category) ? payload.category : null,
          payload.priority && ALLOWED_PRIORITIES.includes(payload.priority) ? payload.priority : null,
          payload.media_asset_id !== undefined,
          payload.media_asset_id || null,
          payload.image_url !== undefined,
          payload.image_url ? sanitizeSafeUrl(payload.image_url) : null,
          payload.destination_type || null,
          payload.destination !== undefined,
          payload.destination ? sanitizeSafeUrl(payload.destination) : null,
          payload.action_button_text !== undefined ? sanitizePlainText(payload.action_button_text) : null,
          payload.attachment_url !== undefined,
          payload.attachment_url ? sanitizeSafeUrl(payload.attachment_url) : null,
          payload.audience_type || null,
          payload.publication_status || null,
          payload.is_featured !== undefined ? Boolean(payload.is_featured) : null,
          payload.is_pinned !== undefined ? Boolean(payload.is_pinned) : null,
          payload.is_visible !== undefined ? Boolean(payload.is_visible) : null,
          payload.display_order !== undefined ? Number(payload.display_order) : null,
          payload.publication_status === 'published' && !cur.published_at ? new Date() : payload.published_at || null,
          payload.scheduled_at !== undefined,
          payload.scheduled_at || null,
          payload.expires_at !== undefined,
          payload.expires_at || null,
          a.id,
          a.name,
        ]
      );

      await HomepagePublicationService.recordHistory(client, {
        updateId: id,
        action: 'EDIT_UPDATE',
        previousValues: { title: cur.title, category: cur.category, priority: cur.priority, publication_status: cur.publication_status },
        newValues: { title: res.rows[0].title, category: res.rows[0].category, priority: res.rows[0].priority, publication_status: res.rows[0].publication_status },
        actor: a,
      });

      return res.rows[0];
    });

    await HomepageUpdateCacheService.bumpVersion('updates');
    if (payload.send_notifications === true && updated.publication_status === 'published') {
      await HomepagePublicationService.maybeDispatchNotifications(updated, a);
    }
    return updated;
  }

  static async deleteOrArchiveUpdate(id, { permanent = false } = {}, actor) {
    const a = resolveActor(actor);
    if (!permanent) {
      return HomepagePublicationService.transitionStatus(id, { status: 'archived' }, a);
    }
    const delRes = await db.query(`DELETE FROM website_homepage_updates WHERE id = $1 RETURNING id`, [id]);
    if (delRes.rows.length === 0) throw ApiError.notFound('Update not found');
    await HomepageUpdateCacheService.bumpVersion('updates');
    return { deleted: true };
  }

  static async reorderUpdates(orderedIds = [], actor = null) {
    const a = resolveActor(actor);
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      throw ApiError.badRequest('orderedIds array is required');
    }
    await withTransaction(async (client) => {
      for (let idx = 0; idx < orderedIds.length; idx++) {
        await client.query(
          `UPDATE website_homepage_updates SET display_order = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [orderedIds[idx], idx + 1, a.id]
        );
      }
    });
    await HomepageUpdateCacheService.bumpVersion('updates');
    return { reordered: orderedIds.length };
  }

  static async listHistory({ updateId = null, limit = 100 } = {}) {
    const params = [];
    let where = '';
    if (updateId) {
      params.push(updateId);
      where = `WHERE h.update_id = $1`;
    }
    params.push(Math.min(200, Number(limit) || 100));
    const res = await db.query(
      `SELECT h.*, u.title AS update_title, u.category, u.publication_status
       FROM website_homepage_update_history h
       LEFT JOIN website_homepage_updates u ON u.id = h.update_id
       ${where}
       ORDER BY h.changed_at DESC
       LIMIT $${params.length}`,
      params
    );
    return res.rows;
  }
}

export default HomepageUpdateService;
