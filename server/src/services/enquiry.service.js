import crypto from 'crypto';
import path from 'path';
import { db, withTransaction } from '../database/index.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { sanitizePlainText, sanitizeRichHtml, sanitizeSafeUrl, sanitizeBuilderSections } from '../utils/htmlSanitizer.js';
import { cache } from '../utils/cache.js';
import { StorageService } from './storage.service.js';
import { sendTransactionalEmail } from './email.service.js';

const ALLOWED_STATUSES = new Set([
  'new',
  'assigned',
  'in_progress',
  'waiting_for_response',
  'resolved',
  'closed',
  'spam',
  'rejected',
  'pending',
  'responded',
]);

const ALLOWED_PRIORITIES = new Set(['low', 'normal', 'high', 'urgent']);
const ALLOWED_FIELD_TYPES = new Set([
  'text',
  'textarea',
  'email',
  'phone',
  'number',
  'date',
  'select',
  'multiselect',
  'radio',
  'checkbox',
  'file',
  'consent',
]);

const AUTHORIZED_STAFF_ROLES = new Set([
  'chairman',
  'super_admin',
  'principal',
  'admission_staff',
  'admin_staff',
  'department_head',
]);

function resolveActor(actor) {
  return {
    id: actor?.userId || actor?.id || null,
    name: actor?.name || actor?.email || 'Website Administrator',
    role: String(actor?.role || 'admin_staff').toLowerCase(),
  };
}

function assertNoScriptsOrUnsafeHtml(val, fieldName = 'Input') {
  if (val === null || val === undefined) return;
  const str = typeof val === 'string' ? val : JSON.stringify(val);
  if (/<\s*script\b|javascript\s*:|vbscript\s*:|on[a-z]+\s*=/i.test(str)) {
    throw ApiError.badRequest(`${fieldName} contains disallowed executable scripts.`, 'UNSAFE_CONTENT_BLOCKED');
  }
}

function escapeCsvCell(value) {
  const s = String(value ?? '').replace(/"/g, '""');
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe}"`;
}

function renderTemplateText(str, vars = {}) {
  let out = String(str || '');
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{{${k}}}`, sanitizePlainText(v ?? ''));
  }
  return out;
}

async function logEnquiryActivity(clientOrDb, { enquiryId = null, actor = null, action, metadata = {} }) {
  const who = resolveActor(actor);
  await clientOrDb
    .query(
      `INSERT INTO website_enquiry_activity_logs (enquiry_id, actor_id, actor_name, actor_role, action, metadata)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [enquiryId || null, who.id, actor ? who.name : 'Public Visitor', actor ? who.role : 'visitor', action, JSON.stringify(metadata || {})]
    )
    .catch(() => {});
}

async function notifyAuthorizedStaff(clientOrDb, { roleNames, title, message, link, priority = 'normal', entityId = null }) {
  const rolesList = roleNames.map((r) => String(r).toLowerCase());
  await clientOrDb
    .query(
      `INSERT INTO notifications (user_id, title, message, notification_type, action_url, category, source_module, priority, related_entity_type, related_entity_id, sent_at)
       SELECT u.id, $1, $2, 'enquiry', $3, 'website_enquiry', 'website_enquiries', $4, 'website_contact_enquiry', $5, CURRENT_TIMESTAMP
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE LOWER(r.name) = ANY($6::text[]) AND u.is_active = TRUE AND COALESCE(u.is_deleted, FALSE) = FALSE
       LIMIT 10`,
      [sanitizePlainText(title), sanitizePlainText(message), link, priority, entityId ? String(entityId) : null, rolesList]
    )
    .catch(() => {});
}

export class EnquiryService {
  // =========================================================================
  // 1. PUBLIC FORM CONFIGURATION & SUBMISSION
  // =========================================================================

  static async getSettings(clientOrDb = db) {
    const res = await clientOrDb.query(`SELECT * FROM website_enquiry_settings WHERE website_configuration_id = 'default' LIMIT 1`);
    if (res.rows[0]) return res.rows[0];
    const ins = await clientOrDb.query(
      `INSERT INTO website_enquiry_settings (website_configuration_id) VALUES ('default') ON CONFLICT (website_configuration_id) DO NOTHING RETURNING *`
    );
    return ins.rows[0] || {};
  }

  static async getPublicFormsConfig() {
    return cache.wrap('public:enquiries:config', 20_000, async () => {
      const [settings, catRes, branchesRes, yearsRes, campRes, formsRes] = await Promise.all([
        this.getSettings(),
        db.query(`SELECT id, category_key, name, description FROM website_enquiry_categories WHERE is_active = TRUE ORDER BY display_order ASC, name ASC`),
        db.query(`SELECT id, code, name, display_name, public_slug FROM branches WHERE is_deleted = FALSE AND is_active = TRUE AND COALESCE(show_on_website, TRUE) = TRUE ORDER BY display_order ASC, name ASC`),
        db.query(`SELECT id, name, code, is_current FROM academic_years WHERE is_active = TRUE AND COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC`),
        db.query(`SELECT id, title, code, status, end_date FROM admission_campaigns WHERE is_published = TRUE AND COALESCE(LOWER(status), 'open') IN ('open', 'active', 'published', 'upcoming') ORDER BY start_date DESC LIMIT 5`),
        db.query(`
          SELECT f.id, f.form_name, f.form_key, f.form_type, f.description, f.configuration, f.active_version,
                 v.id AS version_id, v.schema_json
          FROM website_enquiry_forms f
          LEFT JOIN LATERAL (
            SELECT id, schema_json FROM website_enquiry_form_versions
            WHERE form_id = f.id ORDER BY version_number DESC LIMIT 1
          ) v ON TRUE
          WHERE f.publication_status = 'published'
          ORDER BY f.is_system DESC, f.created_at ASC
        `),
      ]);

      return {
        settings: {
          enableAttachments: Boolean(settings.enable_attachments),
          maxAttachmentMb: Number(settings.max_attachment_mb || 5),
          visitAllowedDays: settings.visit_allowed_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
          visitTimeSlots: settings.visit_time_slots || ['09:30 AM - 11:00 AM', '11:30 AM - 01:00 PM', '02:30 PM - 04:30 PM'],
          homepageDefaultForm: settings.homepage_default_form || 'contact',
          sendAcknowledgementEmail: settings.send_acknowledgement_email !== false,
        },
        categories: catRes.rows,
        branches: branchesRes.rows,
        academicYears: yearsRes.rows,
        campaigns: campRes.rows,
        forms: formsRes.rows,
      };
    });
  }

  static async submitPublicEnquiry(payload, meta = {}) {
    // 1. Honeypot anti-spam trap (silently flag spam if hidden field populated)
    const isHoneypotTriggered = Boolean(payload.website_hp && String(payload.website_hp).trim().length > 0);
    if (isHoneypotTriggered) {
      throw ApiError.badRequest('Submission rejected by spam validation.', 'SPAM_DETECTED');
    }

    assertNoScriptsOrUnsafeHtml(payload.full_name, 'Name');
    assertNoScriptsOrUnsafeHtml(payload.subject, 'Subject');
    assertNoScriptsOrUnsafeHtml(payload.message, 'Message');
    assertNoScriptsOrUnsafeHtml(payload.custom_fields_json, 'Custom fields');

    const fullName = sanitizePlainText(payload.full_name || '').slice(0, 180);
    const email = sanitizePlainText(payload.email || '').trim().toLowerCase().slice(0, 220);
    const phone = sanitizePlainText(payload.phone || '').slice(0, 40);
    const enquiryType = sanitizePlainText(payload.enquiry_type || 'general').toLowerCase().slice(0, 60);
    const subject = sanitizePlainText(payload.subject || (enquiryType === 'callback' ? 'Callback Request' : enquiryType === 'visit' ? 'Campus Visit Request' : 'Website Enquiry')).slice(0, 260);
    const message = sanitizePlainText(payload.message || (enquiryType === 'callback' ? `Preferred callback time: ${payload.preferred_callback_time || 'Any working hour'}` : 'Request submitted via college website.')).slice(0, 5000);

    if (fullName.length < 2) throw ApiError.badRequest('Please provide your full name.');
    if (phone.length < 7) throw ApiError.badRequest('Please provide a valid contact phone number.');
    if (enquiryType !== 'callback' && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))) {
      throw ApiError.badRequest('Please provide a valid email address.');
    }
    if (payload.consent === false) {
      throw ApiError.badRequest('Consent confirmation is required before submitting an enquiry.', 'CONSENT_REQUIRED');
    }

    if (enquiryType === 'visit' && payload.preferred_visit_date) {
      const visitDate = new Date(payload.preferred_visit_date);
      const yesterday = new Date(Date.now() - 86_400_000);
      if (Number.isNaN(visitDate.getTime()) || visitDate < yesterday) {
        throw ApiError.badRequest('Preferred campus visit date must be today or a future date.', 'INVALID_VISIT_DATE');
      }
    }

    const settings = await this.getSettings();

    // Duplicate protection (same email + subject + message within 3 minutes)
    if (email) {
      const dupRes = await db.query(
        `SELECT id, reference_number FROM website_contact_enquiries
         WHERE LOWER(email) = $1 AND LOWER(subject) = LOWER($2) AND created_at > NOW() - INTERVAL '3 minutes'
         LIMIT 1`,
        [email, subject]
      );
      if (dupRes.rows[0]) {
        throw ApiError.conflict(
          `An identical enquiry (${dupRes.rows[0].reference_number}) was already submitted moments ago.`,
          'DUPLICATE_SUBMISSION'
        );
      }
    }

    // Optional attachment validation & private object storage write (before DB insert or cleanly inside flow)
    let savedAttachment = null;
    if (payload.attachment && payload.attachment.data_base64) {
      if (!settings.enable_attachments) {
        throw ApiError.badRequest('File attachments are currently disabled on public enquiries.', 'ATTACHMENTS_DISABLED');
      }
      const { original_filename, mime_type, data_base64 } = payload.attachment;
      const stripped = String(data_base64).includes(',') ? String(data_base64).split(',')[1] : String(data_base64);
      const buffer = Buffer.from(stripped, 'base64');
      const maxBytes = (Number(settings.max_attachment_mb) || 5) * 1024 * 1024;
      if (!buffer.length || buffer.length > maxBytes) {
        throw ApiError.badRequest(`Attachment must be under ${settings.max_attachment_mb || 5} MB.`, 'FILE_TOO_LARGE');
      }
      StorageService.validateMimeAndSize(mime_type, buffer.length, original_filename);
      if (!StorageService.verifyImageMagicBytes(buffer, mime_type)) {
        throw ApiError.badRequest('Attachment file signature does not match declared file format.', 'MAGIC_BYTE_MISMATCH');
      }
      const safeName = String(original_filename || 'attachment').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
      const ext = path.extname(safeName) || '.bin';
      const storageKey = `enquiry-attachments/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}${ext}`;
      await StorageService.writeMediaObject(storageKey, buffer);
      savedAttachment = {
        storageKey,
        originalFilename: safeName,
        mimeType: mime_type,
        byteSize: buffer.length,
        provider: StorageService.getStorageEnvironmentInfo().provider,
      };
    }

    // Resolve form + version metadata if form_key provided
    let sourceFormId = payload.source_form_id || null;
    let formVersionId = payload.form_version_id || null;
    if (payload.form_key && !sourceFormId) {
      const fRes = await db.query(
        `SELECT f.id, v.id AS version_id
         FROM website_enquiry_forms f
         LEFT JOIN LATERAL (
           SELECT id FROM website_enquiry_form_versions WHERE form_id = f.id ORDER BY version_number DESC LIMIT 1
         ) v ON TRUE
         WHERE f.form_key = $1 LIMIT 1`,
        [String(payload.form_key).trim()]
      );
      if (fRes.rows[0]) {
        sourceFormId = fRes.rows[0].id;
        formVersionId = fRes.rows[0].version_id || null;
      }
    }

    const referenceNumber = `ENQ-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
    const priority = ALLOWED_PRIORITIES.has(String(payload.priority || '').toLowerCase())
      ? String(payload.priority).toLowerCase()
      : enquiryType === 'visit' || enquiryType === 'admission'
      ? 'high'
      : 'normal';

    const createdRow = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO website_contact_enquiries (
           reference_number, full_name, email, phone, enquiry_type, branch_interested, academic_year_interested,
           subject, message, status, priority, source_page, source_form_id, form_version_id, source_module,
           parent_guardian_name, current_qualification, preferred_contact_method,
           preferred_visit_date, preferred_time_range, visitor_count, visitor_type, preferred_callback_time,
           custom_fields_json, consent_given, source_ip, user_agent
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'new',$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,TRUE,$24,$25)
         RETURNING *`,
        [
          referenceNumber,
          fullName,
          email || 'callback-only@pending.local',
          phone,
          enquiryType,
          payload.branch_interested ? sanitizePlainText(payload.branch_interested).slice(0, 120) : null,
          payload.academic_year_interested ? sanitizePlainText(payload.academic_year_interested).slice(0, 80) : null,
          subject,
          message,
          priority,
          sanitizePlainText(payload.source_page || '/contact').slice(0, 255),
          sourceFormId,
          formVersionId,
          sanitizePlainText(payload.source_module || 'website_contact').slice(0, 80),
          payload.parent_guardian_name ? sanitizePlainText(payload.parent_guardian_name).slice(0, 180) : null,
          payload.current_qualification ? sanitizePlainText(payload.current_qualification).slice(0, 150) : null,
          payload.preferred_contact_method ? sanitizePlainText(payload.preferred_contact_method).slice(0, 40) : 'email',
          payload.preferred_visit_date || null,
          payload.preferred_time_range ? sanitizePlainText(payload.preferred_time_range).slice(0, 80) : null,
          Math.max(1, Math.min(20, parseInt(payload.visitor_count || 1, 10) || 1)),
          payload.visitor_type ? sanitizePlainText(payload.visitor_type).slice(0, 60) : null,
          payload.preferred_callback_time ? sanitizePlainText(payload.preferred_callback_time).slice(0, 80) : null,
          JSON.stringify({
            ...(sanitizeBuilderSections([payload.custom_fields_json || {}])[0] || {}),
            ...(payload._attribution && typeof payload._attribution === 'object'
              ? {
                  _attribution: {
                    analytics_session_id: sanitizePlainText(payload._attribution.analytics_session_id || '').slice(0, 120) || null,
                    utm_source: sanitizePlainText(payload._attribution.utm_source || '').slice(0, 120) || null,
                    utm_medium: sanitizePlainText(payload._attribution.utm_medium || '').slice(0, 120) || null,
                    utm_campaign: sanitizePlainText(payload._attribution.utm_campaign || '').slice(0, 120) || null,
                    referrer_category: sanitizePlainText(payload._attribution.referrer_category || '').slice(0, 40) || null,
                  },
                }
              : {}),
          }),
          meta.ip || null,
          meta.userAgent ? String(meta.userAgent).slice(0, 300) : null,
        ]
      );
      const row = ins.rows[0];

      if (savedAttachment) {
        const attRes = await client.query(
          `INSERT INTO website_enquiry_attachments (enquiry_id, storage_key, storage_provider, original_filename, mime_type, file_size_bytes)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [row.id, savedAttachment.storageKey, savedAttachment.provider, savedAttachment.originalFilename, savedAttachment.mimeType, savedAttachment.byteSize]
        );
        await client.query(`UPDATE website_contact_enquiries SET attachment_url = $1 WHERE id = $2`, [
          `/api/v1/enquiries/attachments/${attRes.rows[0].id}/download`,
          row.id,
        ]);
      }

      await client.query(
        `INSERT INTO website_enquiry_status_history (enquiry_id, previous_status, new_status, changed_by_name, reason)
         VALUES ($1, NULL, 'new', 'Public Visitor', 'Submitted via website form')`,
        [row.id]
      );
      await logEnquiryActivity(client, {
        enquiryId: row.id,
        action: 'ENQUIRY_SUBMITTED',
        metadata: { referenceNumber, enquiryType, sourcePage: payload.source_page || '/contact' },
      });

      return row;
    });

    // Non-blocking visitor acknowledgement email (never deletes enquiry if email fails!)
    let acknowledgementStatus = 'skipped';
    if (settings.send_acknowledgement_email !== false && email && !email.endsWith('@pending.local')) {
      const [colRes, tplRes] = await Promise.all([
        db.query(`SELECT college_name FROM college_settings ORDER BY id ASC LIMIT 1`),
        db.query(`SELECT id, subject_template, body_html_template FROM communication_email_templates WHERE template_code = 'ENQUIRY_ACK' AND is_active = TRUE LIMIT 1`),
      ]);
      const collegeName = colRes.rows[0]?.college_name || 'College Administration';
      const tpl = tplRes.rows[0];
      const vars = {
        visitor_name: fullName,
        reference_number: referenceNumber,
        enquiry_type: enquiryType,
        college_name: collegeName,
      };
      const emailSubject = tpl ? renderTemplateText(tpl.subject_template, vars) : `Enquiry Received (${referenceNumber}) — ${collegeName}`;
      const emailHtml = tpl
        ? renderTemplateText(tpl.body_html_template, vars)
        : `<p>Dear ${sanitizePlainText(fullName)},</p><p>Thank you for contacting ${sanitizePlainText(collegeName)}. Your reference number is <strong>${referenceNumber}</strong>.</p>`;

      const dispatch = await sendTransactionalEmail({
        to: email,
        subject: emailSubject,
        htmlContent: emailHtml,
        senderName: `${collegeName} Admissions`,
      });
      acknowledgementStatus = !dispatch.success ? 'failed' : dispatch.simulated ? 'simulated' : 'accepted_by_provider';

      await db
        .query(
          `INSERT INTO website_enquiry_responses (enquiry_id, response_channel, subject, response_content, template_id, provider_name, provider_message_id, delivery_status, error_message, sent_by_name, sent_at)
           VALUES ($1, 'email', $2, $3, $4, 'brevo', $5, $6, $7, 'System Auto-Acknowledgement', CURRENT_TIMESTAMP)`,
          [createdRow.id, emailSubject, emailHtml, tpl?.id || null, dispatch.messageId || null, acknowledgementStatus, dispatch.error || null]
        )
        .catch(() => {});
    }

    // Targeted admin role notifications (Chairman/Principal + Admission Staff for admission/visit)
    const targetRoles = [];
    if (settings.notify_chairman_on_new !== false) targetRoles.push('chairman', 'principal', 'super_admin');
    if (settings.notify_admission_staff !== false && (enquiryType === 'admission' || enquiryType === 'visit')) {
      targetRoles.push('admission_staff');
    }
    if (targetRoles.length > 0) {
      await notifyAuthorizedStaff(db, {
        roleNames: [...new Set(targetRoles)],
        title: `New ${enquiryType.toUpperCase()} Enquiry (${referenceNumber})`,
        message: `${fullName} submitted: ${subject}`,
        link: `/admin/website/enquiries/${createdRow.id}`,
        priority,
        entityId: createdRow.id,
      });
    }

    return {
      id: createdRow.id,
      reference_number: createdRow.reference_number,
      full_name: createdRow.full_name,
      enquiry_type: createdRow.enquiry_type,
      subject: createdRow.subject,
      status: createdRow.status,
      acknowledgement_status: acknowledgementStatus,
      created_at: createdRow.created_at,
    };
  }

  // =========================================================================
  // 2. ADMIN OVERVIEW, FILTERED QUEUES, REPORTS & EXPORT
  // =========================================================================

  static async getOverviewMetrics({ dateFrom = null, dateTo = null, category = null } = {}) {
    const conds = ['1=1'];
    const params = [];
    if (dateFrom) {
      params.push(dateFrom);
      conds.push(`created_at >= $${params.length}::timestamptz`);
    }
    if (dateTo) {
      params.push(dateTo);
      conds.push(`created_at <= $${params.length}::timestamptz`);
    }
    if (category && category !== 'all') {
      params.push(category);
      conds.push(`LOWER(enquiry_type) = LOWER($${params.length})`);
    }

    const where = conds.join(' AND ');
    const [countsRes, overdueRes, dailyRes] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE status = 'new')::int AS new_count,
           COUNT(*) FILTER (WHERE status IN ('new', 'pending', 'assigned', 'in_progress', 'waiting_for_response'))::int AS pending_count,
           COUNT(*) FILTER (WHERE status = 'assigned')::int AS assigned_count,
           COUNT(*) FILTER (WHERE status IN ('in_progress', 'in_review'))::int AS in_progress_count,
           COUNT(*) FILTER (WHERE status = 'waiting_for_response')::int AS waiting_count,
           COUNT(*) FILTER (WHERE status IN ('resolved', 'responded'))::int AS resolved_count,
           COUNT(*) FILTER (WHERE status = 'closed')::int AS closed_count,
           COUNT(*) FILTER (WHERE status IN ('spam', 'rejected') OR is_spam = TRUE)::int AS spam_rejected_count,
           COUNT(*) FILTER (WHERE enquiry_type = 'admission')::int AS admission_count,
           COUNT(*) FILTER (WHERE enquiry_type = 'visit')::int AS visit_count,
           COUNT(*) FILTER (WHERE enquiry_type = 'callback')::int AS callback_count,
           COUNT(*) FILTER (WHERE converted_application_id IS NOT NULL)::int AS converted_applications_count
         FROM website_contact_enquiries
         WHERE ${where}`,
        params
      ),
      db.query(`SELECT COUNT(*)::int AS overdue_count FROM website_enquiry_followups WHERE completed_at IS NULL AND scheduled_at < NOW()`),
      db.query(`
        SELECT DATE_TRUNC('day', created_at)::date AS day, COUNT(*)::int AS count
        FROM website_contact_enquiries
        WHERE created_at >= NOW() - INTERVAL '30 days'
        GROUP BY 1 ORDER BY 1 ASC
      `),
    ]);

    return {
      metrics: {
        ...(countsRes.rows[0] || {}),
        overdue_followups: overdueRes.rows[0]?.overdue_count || 0,
      },
      dailyTrend: dailyRes.rows,
    };
  }

  static _buildQueueFilter({ queue = 'all', status = null, category = null, source = null, assignedTo = null, search = '', overdue = false }) {
    const conds = [];
    const params = [];

    if (queue === 'contact') conds.push(`source_module = 'website_contact'`);
    else if (queue === 'admission') conds.push(`enquiry_type = 'admission'`);
    else if (queue === 'academic') conds.push(`enquiry_type = 'academic'`);
    else if (queue === 'parent') conds.push(`enquiry_type = 'parent'`);
    else if (queue === 'visit') conds.push(`enquiry_type = 'visit'`);
    else if (queue === 'callback') conds.push(`enquiry_type = 'callback'`);
    else if (queue === 'general') conds.push(`enquiry_type = 'general'`);
    else if (queue === 'pending') conds.push(`status IN ('new', 'pending', 'assigned', 'in_progress', 'waiting_for_response')`);
    else if (queue === 'new') conds.push(`status = 'new'`);
    else if (queue === 'assigned') conds.push(`status = 'assigned'`);
    else if (queue === 'in_progress') conds.push(`status IN ('in_progress', 'in_review')`);
    else if (queue === 'waiting_for_response') conds.push(`status = 'waiting_for_response'`);
    else if (queue === 'resolved') conds.push(`status IN ('resolved', 'responded')`);
    else if (queue === 'closed') conds.push(`status = 'closed'`);
    else if (queue === 'spam') conds.push(`status IN ('spam', 'rejected') OR is_spam = TRUE`);

    if (status && status !== 'all') {
      params.push(status);
      conds.push(`status = $${params.length}`);
    }
    if (category && category !== 'all') {
      params.push(category);
      conds.push(`LOWER(enquiry_type) = LOWER($${params.length})`);
    }
    if (source && source !== 'all') {
      params.push(source);
      conds.push(`source_module = $${params.length}`);
    }
    if (assignedTo) {
      params.push(assignedTo);
      conds.push(`assigned_to = $${params.length}`);
    }
    if (overdue === true || overdue === 'true') {
      conds.push(`EXISTS (SELECT 1 FROM website_enquiry_followups f WHERE f.enquiry_id = website_contact_enquiries.id AND f.completed_at IS NULL AND f.scheduled_at < NOW())`);
    }
    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      conds.push(`(reference_number ILIKE $${params.length} OR full_name ILIKE $${params.length} OR email ILIKE $${params.length} OR phone ILIKE $${params.length} OR subject ILIKE $${params.length})`);
    }

    return { where: conds.length ? `WHERE ${conds.join(' AND ')}` : '', params };
  }

  static async listEnquiries({ queue = 'all', status = null, category = null, source = null, assignedTo = null, search = '', overdue = false, page = 1, limit = 25 } = {}) {
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
    const offset = (Math.max(1, parseInt(page, 10) || 1) - 1) * safeLimit;
    const { where, params } = this._buildQueueFilter({ queue, status, category, source, assignedTo, search, overdue });

    const [rowsRes, cntRes] = await Promise.all([
      db.query(
        `SELECT e.*,
                (SELECT COUNT(*)::int FROM website_enquiry_followups f WHERE f.enquiry_id = e.id AND f.completed_at IS NULL AND f.scheduled_at < NOW()) AS overdue_followups_count
         FROM website_contact_enquiries e
         ${where}
         ORDER BY e.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, safeLimit, offset]
      ),
      db.query(`SELECT COUNT(*)::int AS total FROM website_contact_enquiries e ${where}`, params),
    ]);

    return {
      items: rowsRes.rows,
      pagination: {
        total: cntRes.rows[0]?.total || 0,
        page: Math.max(1, parseInt(page, 10) || 1),
        limit: safeLimit,
      },
    };
  }

  static async getEnquiryDetail(id) {
    const enqRes = await db.query(`SELECT * FROM website_contact_enquiries WHERE id = $1 LIMIT 1`, [id]);
    const enquiry = enqRes.rows[0];
    if (!enquiry) throw ApiError.notFound('Enquiry not found.');

    const [assignments, notes, statusHistory, followups, responses, attachments, activityLogs, formVersion] = await Promise.all([
      db.query(`SELECT * FROM website_enquiry_assignments WHERE enquiry_id = $1 ORDER BY assigned_at DESC`, [id]),
      db.query(`SELECT * FROM website_enquiry_notes WHERE enquiry_id = $1 ORDER BY created_at DESC`, [id]),
      db.query(`SELECT * FROM website_enquiry_status_history WHERE enquiry_id = $1 ORDER BY changed_at DESC`, [id]),
      db.query(`SELECT * FROM website_enquiry_followups WHERE enquiry_id = $1 ORDER BY scheduled_at ASC`, [id]),
      db.query(`SELECT * FROM website_enquiry_responses WHERE enquiry_id = $1 ORDER BY created_at DESC`, [id]),
      db.query(`SELECT id, enquiry_id, original_filename, mime_type, file_size_bytes, uploaded_at FROM website_enquiry_attachments WHERE enquiry_id = $1 ORDER BY uploaded_at DESC`, [id]),
      db.query(`SELECT * FROM website_enquiry_activity_logs WHERE enquiry_id = $1 ORDER BY created_at DESC LIMIT 80`, [id]),
      enquiry.form_version_id
        ? db.query(`SELECT version_number, schema_json FROM website_enquiry_form_versions WHERE id = $1`, [enquiry.form_version_id])
        : Promise.resolve({ rows: [] }),
    ]);

    return {
      enquiry,
      assignments: assignments.rows,
      notes: notes.rows,
      statusHistory: statusHistory.rows,
      followups: followups.rows,
      responses: responses.rows,
      attachments: attachments.rows,
      activityLogs: activityLogs.rows,
      formVersion: formVersion.rows[0] || null,
    };
  }

  static async getReports() {
    const [overview, byCatRes, bySourceRes, staffPerfRes, avgRes, monthlyRes] = await Promise.all([
      this.getOverviewMetrics(),
      db.query(`SELECT COALESCE(enquiry_type, 'general') AS category, COUNT(*)::int AS count FROM website_contact_enquiries GROUP BY 1 ORDER BY count DESC`),
      db.query(`SELECT COALESCE(source_page, '/contact') AS source_page, COUNT(*)::int AS count FROM website_contact_enquiries GROUP BY 1 ORDER BY count DESC LIMIT 15`),
      db.query(`
        SELECT COALESCE(assigned_name, 'Unassigned') AS staff_name,
               COUNT(*)::int AS assigned_count,
               COUNT(*) FILTER (WHERE status IN ('resolved', 'closed', 'responded'))::int AS resolved_count
        FROM website_contact_enquiries
        GROUP BY 1 ORDER BY assigned_count DESC LIMIT 20
      `),
      db.query(`
        SELECT
          ROUND(AVG(EXTRACT(EPOCH FROM (responded_at - created_at)) / 3600.0)::numeric, 1) AS avg_first_response_hours,
          ROUND(AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600.0)::numeric, 1) AS avg_resolution_hours
        FROM website_contact_enquiries
        WHERE responded_at IS NOT NULL OR resolved_at IS NOT NULL
      `),
      db.query(`
        SELECT TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') AS month, COUNT(*)::int AS count
        FROM website_contact_enquiries
        GROUP BY 1 ORDER BY 1 DESC LIMIT 12
      `),
    ]);

    return {
      overview: overview.metrics,
      dailyTrend: overview.dailyTrend,
      byCategory: byCatRes.rows,
      bySource: bySourceRes.rows,
      staffPerformance: staffPerfRes.rows,
      timings: avgRes.rows[0] || { avg_first_response_hours: null, avg_resolution_hours: null },
      monthlyTrend: monthlyRes.rows,
    };
  }

  static async exportEnquiriesCsv(filters = {}) {
    const { where, params } = this._buildQueueFilter(filters);
    const res = await db.query(
      `SELECT reference_number, enquiry_type, status, priority, full_name, email, phone, branch_interested, subject, assigned_name, created_at, resolved_at
       FROM website_contact_enquiries ${where} ORDER BY created_at DESC LIMIT 2000`,
      params
    );
    const headers = ['Reference', 'Category', 'Status', 'Priority', 'Name', 'Email', 'Phone', 'Program', 'Subject', 'Assigned To', 'Submitted At', 'Resolved At'];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...res.rows.map((r) =>
        [
          r.reference_number,
          r.enquiry_type,
          r.status,
          r.priority,
          r.full_name,
          r.email,
          r.phone,
          r.branch_interested || '',
          r.subject,
          r.assigned_name || '',
          r.created_at?.toISOString?.() || '',
          r.resolved_at?.toISOString?.() || '',
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    return lines.join('\n');
  }

  // =========================================================================
  // 3. ASSIGNMENTS, STATUS, VISIT REVIEW, FOLLOW-UPS, NOTES & EMAIL RESPONSES
  // =========================================================================

  static async listAssignableStaff() {
    const res = await db.query(`
      SELECT u.id, COALESCE(NULLIF(u.username, ''), u.email) AS name, u.email, LOWER(r.name) AS role_name
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.is_active = TRUE AND COALESCE(u.is_deleted, FALSE) = FALSE
        AND LOWER(r.name) = ANY($1::text[])
      ORDER BY name ASC, u.email ASC
    `, [Array.from(AUTHORIZED_STAFF_ROLES)]);
    return res.rows;
  }

  static async assignEnquiry(enquiryId, { assigned_user_id, deadline_at = null, reason = '' }, actor) {
    const who = resolveActor(actor);
    if (!assigned_user_id) throw ApiError.badRequest('Target staff member is required.');

    const staffRes = await db.query(
      `SELECT u.id, COALESCE(NULLIF(u.username, ''), u.email) AS name, u.email, LOWER(r.name) AS role_name
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1 AND u.is_active = TRUE AND COALESCE(u.is_deleted, FALSE) = FALSE`,
      [assigned_user_id]
    );
    const staff = staffRes.rows[0];
    if (!staff || !AUTHORIZED_STAFF_ROLES.has(staff.role_name)) {
      throw ApiError.badRequest('Selected user is not an active authorized admission or administrative staff member.', 'INVALID_ASSIGNEE');
    }

    const updated = await withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM website_contact_enquiries WHERE id = $1 LIMIT 1`, [enquiryId]);
      const cur = curRes.rows[0];
      if (!cur) throw ApiError.notFound('Enquiry not found.');

      const staffLabel = staff.name || staff.email;
      await client.query(`UPDATE website_enquiry_assignments SET unassigned_at = CURRENT_TIMESTAMP WHERE enquiry_id = $1 AND unassigned_at IS NULL`, [enquiryId]);
      await client.query(
        `INSERT INTO website_enquiry_assignments (enquiry_id, assigned_user_id, assigned_user_name, assigned_by, assigned_by_name, deadline_at, assignment_reason)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [enquiryId, staff.id, staffLabel, who.id, who.name, deadline_at || null, sanitizePlainText(reason)]
      );

      const nextStatus = cur.status === 'new' || cur.status === 'pending' ? 'assigned' : cur.status;
      const updRes = await client.query(
        `UPDATE website_contact_enquiries SET assigned_to = $1, assigned_name = $2, status = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4 RETURNING *`,
        [staff.id, staffLabel, nextStatus, enquiryId]
      );

      if (cur.status !== nextStatus) {
        await client.query(
          `INSERT INTO website_enquiry_status_history (enquiry_id, previous_status, new_status, changed_by, changed_by_name, reason)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [enquiryId, cur.status, nextStatus, who.id, who.name, `Assigned to ${staffLabel}`]
        );
      }
      await logEnquiryActivity(client, { enquiryId, actor, action: 'ENQUIRY_ASSIGNED', metadata: { assignedTo: staff.id, staffLabel, deadline_at } });

      // Notify assigned employee
      await client
        .query(
          `INSERT INTO notifications (user_id, title, message, notification_type, action_url, category, source_module, priority, related_entity_type, related_entity_id, sent_at)
           VALUES ($1, $2, $3, 'enquiry_assigned', $4, 'website_enquiry', 'website_enquiries', $5, 'website_contact_enquiry', $6, CURRENT_TIMESTAMP)`,
          [
            staff.id,
            `Enquiry Assigned: ${cur.reference_number}`,
            `Assigned to you by ${who.name}: ${cur.subject}`,
            `/admin/website/enquiries/${enquiryId}`,
            cur.priority || 'normal',
            String(enquiryId),
          ]
        )
        .catch(() => {});

      return updRes.rows[0];
    });

    return updated;
  }

  static async bulkAssignEnquiries({ enquiry_ids = [], assigned_user_id, deadline_at = null, reason = 'Bulk assignment' }, actor) {
    if (!Array.isArray(enquiry_ids) || enquiry_ids.length === 0) {
      throw ApiError.badRequest('Select at least one enquiry for bulk assignment.');
    }
    const results = [];
    for (const id of enquiry_ids.slice(0, 50)) {
      results.push(await this.assignEnquiry(id, { assigned_user_id, deadline_at, reason }, actor));
    }
    return { assignedCount: results.length, items: results };
  }

  static async updateEnquiryStatus(enquiryId, { status, priority = null, reason = '' }, actor) {
    const who = resolveActor(actor);
    if (!ALLOWED_STATUSES.has(status)) {
      throw ApiError.badRequest(`Unsupported enquiry status "${status}".`);
    }
    return withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM website_contact_enquiries WHERE id = $1`, [enquiryId]);
      const cur = curRes.rows[0];
      if (!cur) throw ApiError.notFound('Enquiry not found.');

      const isResolved = status === 'resolved' || status === 'responded';
      const isClosed = status === 'closed';
      const isSpam = status === 'spam' || status === 'rejected';
      const nextPriority = priority && ALLOWED_PRIORITIES.has(priority) ? priority : cur.priority;

      const res = await client.query(
        `UPDATE website_contact_enquiries
         SET status = $1::varchar,
             priority = $2::varchar,
             is_spam = $3::boolean,
             resolved_at = CASE WHEN $4::boolean THEN COALESCE(resolved_at, CURRENT_TIMESTAMP) ELSE resolved_at END,
             closed_at = CASE WHEN $5::boolean THEN COALESCE(closed_at, CURRENT_TIMESTAMP) WHEN $1::text = 'in_progress' THEN NULL ELSE closed_at END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $6::uuid
         RETURNING *`,
        [status, nextPriority, isSpam, isResolved, isClosed, enquiryId]
      );

      await client.query(
        `INSERT INTO website_enquiry_status_history (enquiry_id, previous_status, new_status, changed_by, changed_by_name, reason)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [enquiryId, cur.status, status, who.id, who.name, sanitizePlainText(reason || 'Status updated')]
      );
      await logEnquiryActivity(client, { enquiryId, actor, action: 'STATUS_CHANGED', metadata: { from: cur.status, to: status, reason } });
      return res.rows[0];
    });
  }

  static async reviewCampusVisit(enquiryId, { decision, proposed_date = null, proposed_time = null, remarks = '' }, actor) {
    if (!['approved', 'rescheduled', 'rejected'].includes(decision)) {
      throw ApiError.badRequest('Visit decision must be approved, rescheduled, or rejected.');
    }
    const detail = await this.getEnquiryDetail(enquiryId);
    const enq = detail.enquiry;
    const statusMap = { approved: 'resolved', rescheduled: 'waiting_for_response', rejected: 'closed' };

    await this.updateEnquiryStatus(
      enquiryId,
      { status: statusMap[decision], reason: `Campus visit ${decision}: ${remarks || ''}` },
      actor
    );

    if (proposed_date || proposed_time) {
      await db.query(
        `UPDATE website_contact_enquiries SET preferred_visit_date = COALESCE($1, preferred_visit_date), preferred_time_range = COALESCE($2, preferred_time_range) WHERE id = $3`,
        [proposed_date || null, proposed_time || null, enquiryId]
      );
    }

    const visitDateStr = proposed_date || (enq.preferred_visit_date ? new Date(enq.preferred_visit_date).toLocaleDateString('en-IN') : 'Scheduled Date');
    const visitTimeStr = proposed_time || enq.preferred_time_range || 'Office Hours';
    const messageBody =
      decision === 'approved'
        ? `Your campus visit is confirmed for ${visitDateStr} (${visitTimeStr}). ${remarks}`
        : decision === 'rescheduled'
        ? `We propose an alternative campus visit slot on ${visitDateStr} (${visitTimeStr}). ${remarks}`
        : `We are unable to accommodate your requested campus visit date. ${remarks}`;

    await this.sendResponse(
      enquiryId,
      {
        subject: `Campus Visit Update (${enq.reference_number})`,
        response_content: messageBody,
      },
      actor
    );

    return this.getEnquiryDetail(enquiryId);
  }

  static async addInternalNote(enquiryId, payload, actor) {
    const who = resolveActor(actor);
    const rawNote = payload?.note ?? payload?.note_content ?? '';
    assertNoScriptsOrUnsafeHtml(rawNote, 'Internal note');
    const cleanNote = sanitizePlainText(rawNote).slice(0, 4000);
    if (!cleanNote) throw ApiError.badRequest('Internal note content is required.');

    const check = await db.query(`SELECT id FROM website_contact_enquiries WHERE id = $1`, [enquiryId]);
    if (!check.rows[0]) throw ApiError.notFound('Enquiry not found.');

    const res = await db.query(
      `INSERT INTO website_enquiry_notes (enquiry_id, note, visibility, created_by, created_by_name)
       VALUES ($1,$2,'internal',$3,$4)
       RETURNING *`,
      [enquiryId, cleanNote, who.id, who.name]
    );
    await logEnquiryActivity(db, { enquiryId, actor, action: 'INTERNAL_NOTE_ADDED', metadata: { noteId: res.rows[0].id } });
    return res.rows[0];
  }

  static async createFollowup(enquiryId, payload, actor) {
    const who = resolveActor(actor);
    const cur = await db.query(`SELECT id, reference_number, assigned_to, assigned_name FROM website_contact_enquiries WHERE id = $1`, [enquiryId]);
    if (!cur.rows[0]) throw ApiError.notFound('Enquiry not found.');

    const scheduledAt = payload.scheduled_at ? new Date(payload.scheduled_at) : new Date(Date.now() + 86_400_000);
    if (Number.isNaN(scheduledAt.getTime())) throw ApiError.badRequest('Invalid follow-up schedule timestamp.');

    const assignedId = payload.assigned_to || cur.rows[0].assigned_to || who.id;
    const assignedName = payload.assigned_to_name || cur.rows[0].assigned_name || who.name;

    const res = await db.query(
      `INSERT INTO website_enquiry_followups (enquiry_id, assigned_to, assigned_to_name, scheduled_at, followup_method, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        enquiryId,
        assignedId,
        sanitizePlainText(assignedName),
        scheduledAt.toISOString(),
        sanitizePlainText(payload.followup_method || 'phone').slice(0, 40),
        payload.notes ? sanitizePlainText(payload.notes).slice(0, 2000) : null,
        who.id,
      ]
    );
    await logEnquiryActivity(db, { enquiryId, actor, action: 'FOLLOWUP_SCHEDULED', metadata: { scheduled_at: scheduledAt.toISOString() } });
    return res.rows[0];
  }

  static async completeFollowup(followupId, { outcome, notes = '', next_followup_at = null }, actor) {
    const res = await db.query(
      `UPDATE website_enquiry_followups
       SET outcome = $1,
           notes = COALESCE(NULLIF($2, ''), notes),
           next_followup_at = $3,
           completed_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING *`,
      [sanitizePlainText(outcome || 'contacted'), sanitizePlainText(notes), next_followup_at || null, followupId]
    );
    if (!res.rows[0]) throw ApiError.notFound('Follow-up record not found.');

    if (next_followup_at) {
      await this.createFollowup(
        res.rows[0].enquiry_id,
        { scheduled_at: next_followup_at, followup_method: res.rows[0].followup_method, notes: 'Scheduled next follow-up' },
        actor
      );
    }
    await logEnquiryActivity(db, { enquiryId: res.rows[0].enquiry_id, actor, action: 'FOLLOWUP_COMPLETED', metadata: { outcome } });
    return res.rows[0];
  }

  static async sendResponse(enquiryId, { subject, response_content, template_id = null }, actor) {
    const who = resolveActor(actor);
    assertNoScriptsOrUnsafeHtml(subject, 'Email subject');
    const cleanBody = sanitizeRichHtml(response_content || '');
    if (!cleanBody.trim()) throw ApiError.badRequest('Response message cannot be empty.');

    const enqRes = await db.query(`SELECT * FROM website_contact_enquiries WHERE id = $1`, [enquiryId]);
    const enq = enqRes.rows[0];
    if (!enq) throw ApiError.notFound('Enquiry not found.');

    const emailSubject = sanitizePlainText(subject || `Re: ${enq.subject} (${enq.reference_number})`).slice(0, 280);
    const dispatch = await sendTransactionalEmail({
      to: enq.email,
      subject: emailSubject,
      htmlContent: cleanBody,
      textContent: sanitizePlainText(cleanBody),
    });

    const deliveryStatus = !dispatch.success ? 'failed' : dispatch.simulated ? 'simulated' : 'accepted_by_provider';

    const respRes = await db.query(
      `INSERT INTO website_enquiry_responses
       (enquiry_id, response_channel, subject, response_content, template_id, provider_name, provider_message_id, delivery_status, error_message, sent_by, sent_by_name, sent_at)
       VALUES ($1,'email',$2,$3,$4,'brevo',$5,$6,$7,$8,$9,CURRENT_TIMESTAMP)
       RETURNING *`,
      [enquiryId, emailSubject, cleanBody, template_id || null, dispatch.messageId || null, deliveryStatus, dispatch.error || null, who.id, who.name]
    );

    await db
      .query(
        `INSERT INTO email_dispatch_logs (recipient_group, recipient_count, recipients_list, subject, body_html, status, provider_message_id, error_message, sent_by, sent_by_name, template_id, related_entity_type, related_entity_id)
         VALUES ('enquiry_visitor', 1, $1, $2, $3, $4, $5, $6, $7, $8, $9, 'website_contact_enquiry', $10)`,
        [JSON.stringify([enq.email]), emailSubject, cleanBody, deliveryStatus, dispatch.messageId || null, dispatch.error || null, who.id, who.name, template_id || null, String(enquiryId)]
      )
      .catch(() => {});

    await db.query(
      `UPDATE website_contact_enquiries
       SET response_text = $1, responded_by = $2, responded_at = CURRENT_TIMESTAMP,
           status = CASE WHEN status IN ('new','assigned','in_progress') THEN 'waiting_for_response' ELSE status END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [sanitizePlainText(cleanBody).slice(0, 3000), who.id, enquiryId]
    );

    await logEnquiryActivity(db, { enquiryId, actor, action: 'RESPONSE_SENT', metadata: { deliveryStatus, subject: emailSubject } });
    return respRes.rows[0];
  }

  static async retryResponse(responseId, actor) {
    const res = await db.query(`SELECT * FROM website_enquiry_responses WHERE id = $1`, [responseId]);
    const r = res.rows[0];
    if (!r) throw ApiError.notFound('Response record not found.');
    return this.sendResponse(r.enquiry_id, { subject: r.subject, response_content: r.response_content, template_id: r.template_id }, actor);
  }

  static async convertAdmissionEnquiryToApplication(enquiryId, actor) {
    const who = resolveActor(actor);
    return withTransaction(async (client) => {
      const enqRes = await client.query(`SELECT * FROM website_contact_enquiries WHERE id = $1 LIMIT 1`, [enquiryId]);
      const enq = enqRes.rows[0];
      if (!enq) throw ApiError.notFound('Enquiry not found.');
      if (enq.converted_application_id) {
        throw ApiError.conflict('This enquiry has already been converted into an admission application draft.', 'ALREADY_CONVERTED');
      }

      const [ayRes, yrRes, brRes, campRes] = await Promise.all([
        client.query(`SELECT id FROM academic_years WHERE is_active = TRUE AND COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC LIMIT 1`),
        client.query(`SELECT id FROM years ORDER BY id ASC LIMIT 1`),
        client.query(`SELECT id FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY CASE WHEN LOWER(code) = LOWER($1) OR LOWER(name) = LOWER($1) THEN 0 ELSE 1 END, id ASC LIMIT 1`, [enq.branch_interested || 'MPC']),
        client.query(`SELECT id FROM admission_campaigns WHERE is_published = TRUE ORDER BY start_date DESC NULLS LAST, created_at DESC LIMIT 1`),
      ]);

      if (!ayRes.rows[0] || !yrRes.rows[0] || !brRes.rows[0]) {
        throw ApiError.badRequest('Active Academic Year, Target Year, or Branch is required before converting to an application draft.');
      }

      const appNum = `APP-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
      const appRes = await client.query(
        `INSERT INTO admission_applications (
           application_number, academic_year_id, target_year_id, target_branch_id, first_preference_branch_id,
           campaign_id, applicant_name, applicant_email, applicant_phone, date_of_birth,
           father_name, father_phone, guardian_name, previous_class, status, review_notes
         )
         VALUES ($1,$2,$3,$4,$4,$5,$6,$7,$8,'2009-01-01',$9,$10,$9,$11,'DRAFT',$12)
         RETURNING id, application_number, status`,
        [
          appNum,
          ayRes.rows[0].id,
          yrRes.rows[0].id,
          brRes.rows[0].id,
          campRes.rows[0]?.id || null,
          enq.full_name,
          enq.email,
          enq.phone,
          enq.parent_guardian_name || 'Pending Guardian Verification',
          enq.phone,
          enq.current_qualification || null,
          `Converted from website enquiry ${enq.reference_number} by ${who.name}. Applicant DOB & documents pending verification.`,
        ]
      );

      await client.query(`UPDATE website_contact_enquiries SET converted_application_id = $1, status = 'in_progress', updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [
        appRes.rows[0].id,
        enquiryId,
      ]);
      await logEnquiryActivity(client, {
        enquiryId,
        actor,
        action: 'CONVERTED_TO_ADMISSION_DRAFT',
        metadata: { applicationId: appRes.rows[0].id, applicationNumber: appNum },
      });

      return appRes.rows[0];
    });
  }

  static async downloadAttachment(attachmentId, actor) {
    const res = await db.query(`SELECT * FROM website_enquiry_attachments WHERE id = $1 LIMIT 1`, [attachmentId]);
    const att = res.rows[0];
    if (!att) throw ApiError.notFound('Attachment not found.');
    const buffer = await StorageService.readMediaObject(att.storage_key);
    if (!buffer) throw ApiError.notFound('Stored attachment file could not be read from object storage.');
    await logEnquiryActivity(db, { enquiryId: att.enquiry_id, actor, action: 'ATTACHMENT_DOWNLOADED', metadata: { attachmentId, filename: att.original_filename } });
    return { buffer, mimeType: att.mime_type, filename: att.original_filename };
  }

  // =========================================================================
  // 4. FORM BUILDER, CATEGORIES, TEMPLATES, SETTINGS & AUDIT HISTORY
  // =========================================================================

  static async listCategories() {
    const res = await db.query(`SELECT * FROM website_enquiry_categories ORDER BY display_order ASC, name ASC`);
    return res.rows;
  }

  static async upsertCategory(payload) {
    assertNoScriptsOrUnsafeHtml(payload.name, 'Category name');
    const cleanName = sanitizePlainText(payload.name || '').slice(0, 120);
    if (!cleanName) throw ApiError.badRequest('Category name is required.');
    const key = sanitizePlainText(payload.category_key || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')).slice(0, 60);

    const res = await db.query(
      `INSERT INTO website_enquiry_categories (category_key, name, description, is_active, display_order)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (category_key) DO UPDATE SET
         name = EXCLUDED.name, description = EXCLUDED.description, is_active = EXCLUDED.is_active, display_order = EXCLUDED.display_order, updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [key, cleanName, sanitizePlainText(payload.description || ''), payload.is_active !== false, Number(payload.display_order) || 0]
    );
    cache.del('public:enquiries:config');
    return res.rows[0];
  }

  static async deleteCategory(id) {
    const res = await db.query(`DELETE FROM website_enquiry_categories WHERE id = $1 RETURNING id`, [id]);
    if (!res.rows[0]) throw ApiError.notFound('Category not found.');
    cache.del('public:enquiries:config');
    return { deleted: true, id };
  }

  static validateFormFieldsSchema(fields = []) {
    if (!Array.isArray(fields) || fields.length === 0) {
      throw ApiError.badRequest('Form must include at least one valid field.');
    }
    const cleanFields = [];
    for (let i = 0; i < fields.length; i += 1) {
      const f = fields[i];
      if (!f || typeof f !== 'object') continue;
      const type = String(f.type || '').trim();
      if (!ALLOWED_FIELD_TYPES.has(type)) {
        throw ApiError.badRequest(`Unsupported form field type "${type}".`, 'UNSUPPORTED_FIELD_TYPE');
      }
      assertNoScriptsOrUnsafeHtml(f.label, 'Field label');
      assertNoScriptsOrUnsafeHtml(f.placeholder, 'Placeholder');
      assertNoScriptsOrUnsafeHtml(f.helpText, 'Help text');
      assertNoScriptsOrUnsafeHtml(f.options, 'Options');
      cleanFields.push({
        key: sanitizePlainText(f.key || `field_${i + 1}`).toLowerCase().replace(/[^a-z0-9_]/g, '_'),
        label: sanitizePlainText(f.label || `Field ${i + 1}`).slice(0, 140),
        type,
        placeholder: sanitizePlainText(f.placeholder || '').slice(0, 180),
        helpText: sanitizePlainText(f.helpText || '').slice(0, 260),
        required: Boolean(f.required),
        isVisible: f.isVisible !== false,
        options: Array.isArray(f.options) ? f.options.map((o) => sanitizePlainText(String(o)).slice(0, 120)).filter(Boolean) : [],
        condition: f.condition && typeof f.condition === 'object' ? f.condition : null,
      });
    }
    return cleanFields;
  }

  static async listForms() {
    const res = await db.query(`
      SELECT f.*,
             v.id AS latest_version_id, v.version_number AS latest_version_number, v.schema_json, v.published_at
      FROM website_enquiry_forms f
      LEFT JOIN LATERAL (
        SELECT id, version_number, schema_json, published_at FROM website_enquiry_form_versions
        WHERE form_id = f.id ORDER BY version_number DESC LIMIT 1
      ) v ON TRUE
      ORDER BY f.is_system DESC, f.created_at ASC
    `);
    return res.rows;
  }

  static async saveOrPublishForm(payload, actor) {
    const who = resolveActor(actor);
    assertNoScriptsOrUnsafeHtml(payload.form_name, 'Form name');
    const cleanName = sanitizePlainText(payload.form_name || '').slice(0, 160);
    if (!cleanName) throw ApiError.badRequest('Form name is required.');
    const formKey = sanitizePlainText(payload.form_key || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')).slice(0, 80);
    const cleanSchema = this.validateFormFieldsSchema(payload.schema_json || []);

    return withTransaction(async (client) => {
      const exRes = await client.query(`SELECT * FROM website_enquiry_forms WHERE form_key = $1 LIMIT 1`, [formKey]);
      let formRow = exRes.rows[0];

      if (!formRow) {
        const ins = await client.query(
          `INSERT INTO website_enquiry_forms (form_name, form_key, form_type, description, configuration, publication_status, active_version, created_by, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6,1,$7,$7) RETURNING *`,
          [
            cleanName,
            formKey,
            sanitizePlainText(payload.form_type || 'custom'),
            sanitizePlainText(payload.description || ''),
            JSON.stringify(sanitizeBuilderSections([payload.configuration || {}])[0] || {}),
            payload.publish ? 'published' : 'draft',
            who.id,
          ]
        );
        formRow = ins.rows[0];
      } else {
        const nextVer = payload.publish ? Number(formRow.active_version || 1) + 1 : Number(formRow.active_version || 1);
        const upd = await client.query(
          `UPDATE website_enquiry_forms
           SET form_name = $1, description = $2, configuration = $3,
               publication_status = CASE WHEN $4 THEN 'published' ELSE publication_status END,
               active_version = $5, updated_by = $6, updated_at = CURRENT_TIMESTAMP
           WHERE id = $7 RETURNING *`,
          [
            cleanName,
            sanitizePlainText(payload.description || ''),
            JSON.stringify(sanitizeBuilderSections([payload.configuration || {}])[0] || {}),
            Boolean(payload.publish),
            nextVer,
            who.id,
            formRow.id,
          ]
        );
        formRow = upd.rows[0];
      }

      const latestVerRes = await client.query(`SELECT COALESCE(MAX(version_number), 0)::int AS m FROM website_enquiry_form_versions WHERE form_id = $1`, [formRow.id]);
      const targetVersion = payload.publish || latestVerRes.rows[0].m === 0 ? latestVerRes.rows[0].m + 1 : latestVerRes.rows[0].m;

      const verRes = await client.query(
        `INSERT INTO website_enquiry_form_versions (form_id, version_number, schema_json, created_by)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (form_id, version_number) DO UPDATE SET schema_json = EXCLUDED.schema_json, published_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [formRow.id, targetVersion, JSON.stringify(cleanSchema), who.id]
      );

      await logEnquiryActivity(client, { actor, action: payload.publish ? 'FORM_PUBLISHED' : 'FORM_SAVED', metadata: { formKey, version: targetVersion } });
      cache.del('public:enquiries:config');
      return { form: formRow, version: verRes.rows[0] };
    });
  }

  static async updateSettings(payload, actor) {
    const who = resolveActor(actor);
    const cur = await this.getSettings();
    const res = await db.query(
      `UPDATE website_enquiry_settings
       SET send_acknowledgement_email = $1,
           notify_chairman_on_new = $2,
           notify_admission_staff = $3,
           enable_attachments = $4,
           max_attachment_mb = $5,
           visit_allowed_days = $6,
           visit_time_slots = $7,
           homepage_default_form = $8,
           retention_days = $9,
           updated_by = $10,
           updated_at = CURRENT_TIMESTAMP
       WHERE website_configuration_id = 'default'
       RETURNING *`,
      [
        payload.send_acknowledgement_email !== undefined ? Boolean(payload.send_acknowledgement_email) : cur.send_acknowledgement_email,
        payload.notify_chairman_on_new !== undefined ? Boolean(payload.notify_chairman_on_new) : cur.notify_chairman_on_new,
        payload.notify_admission_staff !== undefined ? Boolean(payload.notify_admission_staff) : cur.notify_admission_staff,
        payload.enable_attachments !== undefined ? Boolean(payload.enable_attachments) : cur.enable_attachments,
        Math.max(1, Math.min(20, Number(payload.max_attachment_mb ?? cur.max_attachment_mb ?? 5))),
        JSON.stringify(Array.isArray(payload.visit_allowed_days) ? payload.visit_allowed_days : cur.visit_allowed_days),
        JSON.stringify(Array.isArray(payload.visit_time_slots) ? payload.visit_time_slots : cur.visit_time_slots),
        ['contact', 'general', 'admission', 'callback'].includes(payload.homepage_default_form) ? payload.homepage_default_form : cur.homepage_default_form,
        Math.max(30, Number(payload.retention_days ?? cur.retention_days ?? 730)),
        who.id,
      ]
    );
    cache.del('public:enquiries:config');
    return res.rows[0];
  }

  static async listTemplates() {
    const res = await db.query(`SELECT * FROM communication_email_templates ORDER BY template_code ASC`);
    return res.rows;
  }

  static async upsertTemplate(payload, actor) {
    const who = resolveActor(actor);
    assertNoScriptsOrUnsafeHtml(payload.subject_template, 'Subject template');
    const code = sanitizePlainText(payload.template_code || `ENQUIRY_${Date.now().toString(36)}`).toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 60);
    const name = sanitizePlainText(payload.template_name || code).slice(0, 140);
    const subj = sanitizePlainText(payload.subject_template || '').slice(0, 260);
    const body = sanitizeRichHtml(payload.body_html_template || '');
    if (!subj || !body) throw ApiError.badRequest('Template subject and HTML body are required.');

    const res = await db.query(
      `INSERT INTO communication_email_templates (template_code, template_name, subject_template, body_html_template, is_active, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (template_code) DO UPDATE SET
         template_name = EXCLUDED.template_name, subject_template = EXCLUDED.subject_template,
         body_html_template = EXCLUDED.body_html_template, version_number = communication_email_templates.version_number + 1,
         updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [code, name, subj, body, payload.is_active !== false, who.id]
    );
    return res.rows[0];
  }

  static async listActivityLogs(limit = 80) {
    const res = await db.query(`SELECT * FROM website_enquiry_activity_logs ORDER BY created_at DESC LIMIT $1`, [Math.min(200, Math.max(1, Number(limit) || 80))]);
    return res.rows;
  }
}

export default EnquiryService;
