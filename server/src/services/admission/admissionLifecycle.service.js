import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { env } from '../../config/env.js';
import { AuditRepository } from '../../repositories/index.js';
import { StorageService } from '../storage.service.js';
import { sendTransactionalEmail } from '../email.service.js';
import { invalidateAdmissionCaches } from './admissionCampaign.service.js';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png']);

function validateUploadedDocMeta(doc, reqRule = null) {
  const filename = String(doc.originalFilename || '').trim();
  const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';
  const mime = String(doc.mimeType || '').toLowerCase();

  const allowedFormats = Array.isArray(reqRule?.allowed_formats)
    ? reqRule.allowed_formats.map((x) => String(x).toLowerCase())
    : Array.from(ALLOWED_EXTENSIONS);

  if (!ALLOWED_EXTENSIONS.has(ext) || !allowedFormats.includes(ext) || !ALLOWED_MIME_TYPES.has(mime)) {
    throw ApiError.badRequest(
      `Invalid file "${filename}" (${mime}). Allowed formats: ${allowedFormats.join(', ').toUpperCase()}`,
      'INVALID_FILE_TYPE'
    );
  }

  const maxBytes = Number(reqRule?.maximum_file_size || 5 * 1024 * 1024);
  if (Number(doc.fileSizeBytes || 0) > maxBytes) {
    throw ApiError.badRequest(
      `File "${filename}" exceeds maximum allowed size (${Math.round(maxBytes / 1024)} KB)`,
      'FILE_TOO_LARGE'
    );
  }
}

async function dispatchAdmissionNotification({ applicationId = null, to, type, subject, bodyText, actorId = null }) {
  if (!to || !String(to).includes('@')) return null;

  const res = await sendTransactionalEmail({
    to,
    subject,
    htmlContent: `<div style="font-family:sans-serif;line-height:1.5;color:#1e293b"><h3>${subject}</h3><p>${bodyText}</p></div>`,
    textContent: bodyText,
  });

  const status = res?.success ? 'SENT' : 'FAILED';
  const ins = await query(
    `INSERT INTO admission_notifications (
       application_id, recipient_email, notification_type, subject, body_preview,
       delivery_status, provider_message_id, sent_at, failure_reason, triggered_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [
      applicationId,
      to,
      type,
      subject,
      bodyText.slice(0, 500),
      status,
      res?.messageId || null,
      res?.success ? new Date() : null,
      res?.error || null,
      actorId,
    ]
  ).catch(() => ({ rows: [] }));

  await query(
    `INSERT INTO email_dispatch_logs (recipient_group, recipient_count, recipients_list, subject, body_html, status, provider_message_id, error_message, sent_by)
     VALUES ($1, 1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      `admission_${type.toLowerCase()}`,
      JSON.stringify([to]),
      subject,
      `<p>${bodyText}</p>`,
      res?.success ? 'sent' : 'failed',
      res?.messageId || null,
      res?.error || null,
      actorId,
    ]
  ).catch(() => {});

  return ins.rows[0] || { delivery_status: status, provider_message_id: res?.messageId || null };
}

function formatTemplate(template, vars) {
  let out = String(template || '');
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{{${k}}}`, v ?? '');
  }
  return out;
}

export const AdmissionLifecycleService = {
  dispatchAdmissionNotification,

  async submitApplication(payload, actor = null) {
    const isAdmin = Boolean(actor && ['chairman', 'super_admin', 'principal', 'admin_staff'].includes(String(actor.role).toLowerCase()));

    const data = await withTransaction(async (client) => {
      const settings = (await client.query('SELECT * FROM admission_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
      if (!isAdmin && settings.allow_public_applications === false) {
        throw ApiError.forbidden('Public online admissions are currently closed by administration', 'PUBLIC_ADMISSIONS_DISABLED');
      }

      const camp = (
        await client.query(
          `SELECT c.*, ay.name AS academic_year_name
           FROM admission_campaigns c
           JOIN academic_years ay ON ay.id = c.academic_year_id
           WHERE c.id = $1 FOR SHARE`,
          [payload.campaignId]
        )
      ).rows[0];
      if (!camp) throw ApiError.notFound('Admission campaign not found');

      if (!isAdmin && String(camp.status || '').toUpperCase() !== 'PUBLISHED' && camp.is_published !== true) {
        throw ApiError.badRequest('This admission campaign is not currently open for applications', 'CAMPAIGN_NOT_PUBLISHED');
      }

      const ayId = payload.academicYearId || camp.academic_year_id;

      // Branch availability check
      const branchCfg = (
        await client.query(
          `SELECT abc.*, b.code AS branch_code, b.name AS branch_name
           FROM admission_branch_configurations abc
           JOIN branches b ON b.id = abc.branch_id
           WHERE abc.campaign_id = $1 AND abc.branch_id = $2 AND abc.is_available = TRUE`,
          [camp.id, payload.preferredBranchId]
        )
      ).rows[0];

      if (!branchCfg) {
        // Fallback check if branch exists in branches master & no campaign branch configs were created
        const cntCfg = (await client.query('SELECT COUNT(*)::int AS cnt FROM admission_branch_configurations WHERE campaign_id = $1', [camp.id])).rows[0].cnt;
        if (cntCfg > 0) {
          throw ApiError.badRequest('Selected branch is not available in this admission campaign', 'BRANCH_NOT_IN_CAMPAIGN');
        }
        const br = (await client.query('SELECT id, code, name FROM branches WHERE id = $1 AND is_deleted = FALSE AND is_active = TRUE', [payload.preferredBranchId])).rows[0];
        if (!br) throw ApiError.notFound('Selected branch not found or inactive');
      }

      // Duplicate check (phone + DOB within campaign)
      if (!settings.allow_duplicate_phone_applications && !payload.saveAsDraft) {
        const dup = await client.query(
          `SELECT id, application_number FROM admission_applications
           WHERE campaign_id = $1 AND is_archived = FALSE
             AND UPPER(COALESCE(status,'')) <> 'WITHDRAWN'
             AND date_of_birth = $2::date
             AND (TRIM(applicant_phone) = TRIM($3) OR (LOWER(TRIM(COALESCE(applicant_email,''))) = LOWER(TRIM($4)) AND TRIM($4) <> ''))
           LIMIT 1`,
          [camp.id, payload.dateOfBirth, payload.applicantPhone, payload.applicantEmail || '']
        );
        if (dup.rows.length) {
          throw ApiError.conflict(
            `An active application (${dup.rows[0].application_number}) already exists for this applicant in this campaign`,
            'DUPLICATE_APPLICATION'
          );
        }
      }

      // Load dynamic form fields & required document rules
      const [fieldsRes, reqDocsRes] = await Promise.all([
        client.query('SELECT * FROM admission_form_fields WHERE campaign_id = $1 AND is_active = TRUE ORDER BY display_order ASC', [camp.id]),
        client.query('SELECT * FROM admission_document_requirements WHERE campaign_id = $1 AND is_active = TRUE ORDER BY display_order ASC', [camp.id]),
      ]);

      if (!payload.saveAsDraft) {
        for (const f of fieldsRes.rows) {
          if (f.is_required) {
            const v = payload.customFieldValues?.[f.field_key] ?? payload.customFieldValues?.[f.id];
            if (v === undefined || v === null || String(v).trim() === '') {
              throw ApiError.badRequest(`Required form field "${f.field_name}" is missing`, 'MISSING_REQUIRED_FIELD');
            }
          }
        }
      }

      // Validate ALL uploaded files strictly before inserting DB rows
      const reqByKey = new Map(reqDocsRes.rows.map((r) => [r.document_key.toLowerCase(), r]));
      const reqById = new Map(reqDocsRes.rows.map((r) => [r.id, r]));
      const uploadedDocs = Array.isArray(payload.documents) ? payload.documents : [];
      for (const doc of uploadedDocs) {
        const rule = reqById.get(doc.documentRequirementId) || reqByKey.get(String(doc.documentType || '').toLowerCase()) || null;
        validateUploadedDocMeta(doc, rule);
      }

      if (!payload.saveAsDraft && reqDocsRes.rows.some((r) => r.is_required)) {
        const providedKeys = new Set(uploadedDocs.map((d) => String(d.documentType || '').toLowerCase()));
        const providedReqIds = new Set(uploadedDocs.map((d) => d.documentRequirementId).filter(Boolean));
        for (const r of reqDocsRes.rows) {
          if (r.is_required && !providedKeys.has(r.document_key.toLowerCase()) && !providedReqIds.has(r.id)) {
            throw ApiError.badRequest(`Mandatory document "${r.document_name}" must be uploaded before submission`, 'MISSING_REQUIRED_DOCUMENT');
          }
        }
      }

      const appNumber = `APP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const appStatus = payload.saveAsDraft ? 'DRAFT' : 'SUBMITTED';

      const appIns = await client.query(
        `INSERT INTO admission_applications (
           institution_id, campaign_id, application_number, academic_year_id, target_year_id,
           target_branch_id, first_preference_branch_id, second_preference_branch_id, third_preference_branch_id,
           preferred_section_id, admission_category, applicant_name, applicant_email, applicant_phone,
           date_of_birth, gender, nationality, state, district, pincode, current_address, permanent_address,
           father_name, father_phone, mother_name, guardian_name, guardian_phone, parent_email, parent_occupation,
           tenth_school_name, tenth_board, tenth_hall_ticket_no, tenth_gpa_or_marks,
           previous_institution, previous_board, previous_class, previous_passing_year, previous_hall_ticket, previous_percentage,
           hostel_required, transport_required, photo_url, application_fee_amount, payment_status,
           status, verification_status, submitted_at
         ) VALUES (
           1,$1,$2,$3,$4,$5,$5,$6,$7,$8,$9,$10,$11,$12,$13::date,$14,$15,$16,$17,$18,$19,$20,
           $21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$28,$29,$32,$33,$30,$34,$35,$36,$37,$38,'UNPAID',
           $39,'PENDING',$40
         ) RETURNING *`,
        [
          camp.id,
          appNumber,
          ayId,
          payload.targetYearId || 1,
          payload.preferredBranchId,
          payload.secondPreferenceBranchId || null,
          payload.thirdPreferenceBranchId || null,
          payload.preferredSectionId || null,
          payload.admissionCategory || 'General',
          payload.studentFullName.trim(),
          payload.applicantEmail || payload.parentEmail || null,
          payload.applicantPhone.trim(),
          payload.dateOfBirth,
          payload.gender || null,
          payload.nationality || 'Indian',
          payload.state || null,
          payload.district || null,
          payload.pincode || null,
          payload.currentAddress || payload.permanentAddress,
          payload.permanentAddress,
          payload.fatherName.trim(),
          payload.fatherPhone.trim(),
          payload.motherName || null,
          payload.guardianName || payload.fatherName.trim(),
          payload.guardianPhone || payload.fatherPhone.trim(),
          payload.parentEmail || payload.applicantEmail || null,
          payload.parentOccupation || null,
          payload.previousSchool,
          payload.previousBoard || 'SSC',
          payload.previousHallTicket || null,
          payload.tenthGpaOrMarks || (payload.previousPercentage ? `${payload.previousPercentage}%` : 'Passed'),
          payload.previousClass || '10th / SSC',
          payload.previousPassingYear || null,
          payload.previousPercentage ?? null,
          Boolean(payload.hostelRequired),
          Boolean(payload.transportRequired),
          payload.photoUrl || null,
          branchCfg?.application_fee_amount ?? camp.application_fee ?? settings.default_application_fee ?? 500,
          appStatus,
          payload.saveAsDraft ? null : new Date(),
        ]
      );
      const application = appIns.rows[0];

      // Store dynamic custom field values
      for (const ff of fieldsRes.rows) {
        const val = payload.customFieldValues?.[ff.field_key] ?? payload.customFieldValues?.[ff.id];
        if (val !== undefined) {
          await client.query(
            `INSERT INTO admission_custom_field_values (application_id, form_field_id, value)
             VALUES ($1,$2,$3) ON CONFLICT (application_id, form_field_id) DO UPDATE SET value = EXCLUDED.value`,
            [application.id, ff.id, JSON.stringify(val)]
          );
        }
      }

      // Store private documents via StorageService
      for (const doc of uploadedDocs) {
        const stored = await StorageService.uploadFile(
          {
            original_filename: doc.originalFilename,
            mime_type: doc.mimeType,
            data_base64: doc.dataBase64 || null,
            external_url: doc.externalUrl || null,
            domain: 'admissions',
            entity_type: 'admission_document',
            entity_id: application.id,
            is_private: true,
          },
          actor || { role: 'public_applicant' }
        );

        await client.query(
          `INSERT INTO admission_document_uploads (
             application_id, document_requirement_id, document_type, original_filename,
             storage_path, storage_bucket, file_size_kb, file_size_bytes, mime_type, verification_status, uploaded_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'PENDING',$10)`,
          [
            application.id,
            doc.documentRequirementId || reqByKey.get(String(doc.documentType || '').toLowerCase())?.id || null,
            doc.documentType,
            doc.originalFilename,
            stored.object_path || `admissions/${application.id}/${doc.originalFilename}`,
            stored.bucket || 'erp-private',
            Math.max(1, Math.round(Number(doc.fileSizeBytes || 1024) / 1024)),
            Number(doc.fileSizeBytes || 0),
            doc.mimeType,
            actor?.id || null,
          ]
        );
      }

      await client.query(
        `INSERT INTO admission_status_history (application_id, previous_status, new_status, changed_by, reason)
         VALUES ($1, NULL, $2, $3, 'Application created via Online Admission Portal')`,
        [application.id, appStatus, actor?.id || null]
      );

      await client.query(
        `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
         VALUES ('admission_applications', $1, $2, $3, $4)`,
        [application.id, `APPLICATION_${appStatus}`, actor?.id || null, JSON.stringify({ applicationNumber: appNumber, campaignId: camp.id })]
      );

      return { application, camp, settings };
    });

    invalidateAdmissionCaches();

    // Post-commit customizable confirmation email
    const notifyEmail = data.application.applicant_email || data.application.parent_email;
    let notification = null;
    if (data.application.status === 'SUBMITTED' && notifyEmail) {
      const tpl = data.settings?.email_templates?.submitted || 'Application {{applicationNumber}} received successfully.';
      notification = await dispatchAdmissionNotification({
        applicationId: data.application.id,
        to: notifyEmail,
        type: 'APPLICATION_SUBMITTED',
        subject: `Application Received — ${data.application.application_number}`,
        bodyText: formatTemplate(tpl, {
          applicationNumber: data.application.application_number,
          studentName: data.application.applicant_name,
          academicYear: data.camp.academic_year_name,
        }),
        actorId: actor?.id || null,
      });
    }

    return {
      application: data.application,
      notification,
    };
  },

  async uploadApplicationDocument(applicationId, payload, actor = null) {
    const appRes = await query('SELECT * FROM admission_applications WHERE id = $1 AND is_archived = FALSE', [applicationId]);
    if (!appRes.rows.length) throw ApiError.notFound('Application not found');
    const app = appRes.rows[0];

    let rule = null;
    if (payload.documentRequirementId) {
      rule = (await query('SELECT * FROM admission_document_requirements WHERE id = $1', [payload.documentRequirementId])).rows[0];
    } else if (app.campaign_id) {
      rule = (
        await query('SELECT * FROM admission_document_requirements WHERE campaign_id = $1 AND LOWER(document_key) = LOWER($2) LIMIT 1', [
          app.campaign_id,
          payload.documentType,
        ])
      ).rows[0];
    }

    validateUploadedDocMeta(payload, rule);

    const stored = await StorageService.uploadFile(
      {
        original_filename: payload.originalFilename,
        mime_type: payload.mimeType,
        data_base64: payload.dataBase64 || null,
        external_url: payload.externalUrl || null,
        domain: 'admissions',
        entity_type: 'admission_document',
        entity_id: applicationId,
        is_private: true,
      },
      actor || { role: 'public_applicant' }
    );

    const ins = await withTransaction(async (client) => {
      const docRow = (
        await client.query(
          `INSERT INTO admission_document_uploads (
             application_id, document_requirement_id, document_type, original_filename,
             storage_path, storage_bucket, file_size_kb, file_size_bytes, mime_type, verification_status, uploaded_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'PENDING',$10) RETURNING *`,
          [
            applicationId,
            rule?.id || payload.documentRequirementId || null,
            payload.documentType,
            payload.originalFilename,
            stored.object_path || `admissions/${applicationId}/${payload.originalFilename}`,
            stored.bucket || 'erp-private',
            Math.max(1, Math.round(Number(payload.fileSizeBytes || 1024) / 1024)),
            Number(payload.fileSizeBytes || 0),
            payload.mimeType,
            actor?.id || null,
          ]
        )
      ).rows[0];

      // If applicant was asked for correction, transition smoothly back to UNDER_REVIEW for verification
      if (['CORRECTION_REQUIRED', 'CORRECTION_REQUESTED'].includes(String(app.status).toUpperCase())) {
        await client.query(
          `UPDATE admission_applications
           SET status = 'UNDER_REVIEW', verification_status = 'PENDING', updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [applicationId]
        );
        await client.query(
          `INSERT INTO admission_status_history (application_id, previous_status, new_status, changed_by, reason)
           VALUES ($1, $2, 'UNDER_REVIEW', $3, 'Applicant resubmitted corrected document')`,
          [applicationId, app.status, actor?.id || null]
        );
      }

      await client.query(
        `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
         VALUES ('admission_document_uploads', $1, 'DOCUMENT_UPLOADED', $2, $3)`,
        [docRow.id, actor?.id || null, JSON.stringify({ applicationId, documentType: payload.documentType, fileName: payload.originalFilename })]
      );

      return docRow;
    });

    invalidateAdmissionCaches();
    return ins;
  },

  async listApplications({
    status = null,
    verificationStatus = null,
    campaignId = null,
    academicYearId = null,
    branchId = null,
    sectionId = null,
    includeArchived = false,
    search = '',
    sortBy = 'submitted_at',
    sortDir = 'DESC',
    page = 1,
    limit = 20,
  } = {}) {
    const allowedSort = {
      submitted_at: 'COALESCE(aa.submitted_at, aa.created_at)',
      applicant_name: 'aa.applicant_name',
      application_number: 'aa.application_number',
      previous_percentage: 'COALESCE(aa.previous_percentage, 0)',
      status: 'aa.status',
    };
    const sortExpr = allowedSort[sortBy] || allowedSort.submitted_at;
    const dir = String(sortDir).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const pageNum = Math.max(1, Number(page) || 1);
    const pageLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const offset = (pageNum - 1) * pageLimit;

    const searchParam = search?.trim() ? `%${search.trim()}%` : null;
    const params = [
      status ? String(status).toUpperCase() : null,
      verificationStatus ? String(verificationStatus).toUpperCase() : null,
      campaignId ? Number(campaignId) : null,
      academicYearId ? Number(academicYearId) : null,
      branchId ? Number(branchId) : null,
      sectionId ? Number(sectionId) : null,
      Boolean(includeArchived),
      searchParam,
    ];

    const where = `
      WHERE ($7::boolean = TRUE OR aa.is_archived = FALSE)
        AND ($1::text IS NULL OR UPPER(COALESCE(aa.status,'')) = $1)
        AND ($2::text IS NULL OR UPPER(COALESCE(aa.verification_status,'')) = $2)
        AND ($3::int IS NULL OR aa.campaign_id = $3)
        AND ($4::int IS NULL OR aa.academic_year_id = $4)
        AND ($5::int IS NULL OR COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id) = $5)
        AND ($6::int IS NULL OR COALESCE(aa.allocated_section_id, aa.preferred_section_id) = $6)
        AND ($8::text IS NULL OR aa.application_number ILIKE $8 OR aa.applicant_name ILIKE $8 OR aa.applicant_phone ILIKE $8 OR aa.father_name ILIKE $8 OR aa.father_phone ILIKE $8)
    `;

    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM admission_applications aa ${where}`, params),
      query(
        `SELECT aa.*,
                c.title AS campaign_title,
                ay.name AS academic_year_name,
                b.code AS branch_code, b.name AS branch_name,
                s.code AS section_code, s.name AS section_name,
                (SELECT COUNT(*)::int FROM admission_document_uploads adu WHERE adu.application_id = aa.id) AS total_docs,
                (SELECT COUNT(*)::int FROM admission_document_uploads adu WHERE adu.application_id = aa.id AND UPPER(adu.verification_status) = 'VERIFIED') AS verified_docs
         FROM admission_applications aa
         LEFT JOIN admission_campaigns c ON c.id = aa.campaign_id
         LEFT JOIN academic_years ay ON ay.id = aa.academic_year_id
         LEFT JOIN branches b ON b.id = COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id)
         LEFT JOIN sections s ON s.id = COALESCE(aa.allocated_section_id, aa.preferred_section_id)
         ${where}
         ORDER BY ${sortExpr} ${dir}, aa.id ASC
         LIMIT $9 OFFSET $10`,
        [...params, pageLimit, offset]
      ),
    ]);

    return {
      applications: rowsRes.rows,
      pagination: {
        total: countRes.rows[0].total,
        page: pageNum,
        limit: pageLimit,
        pages: Math.max(1, Math.ceil(countRes.rows[0].total / pageLimit)),
      },
    };
  },

  async getApplicationDetail(applicationId, actor = null) {
    const appRes = await query(
      `SELECT aa.*,
              c.title AS campaign_title, c.code AS campaign_code,
              ay.name AS academic_year_name,
              b1.code AS first_branch_code, b1.name AS first_branch_name,
              b2.code AS second_branch_code, b2.name AS second_branch_name,
              ab.code AS allocated_branch_code, ab.name AS allocated_branch_name,
              sec.code AS allocated_section_code, sec.name AS allocated_section_name
       FROM admission_applications aa
       LEFT JOIN admission_campaigns c ON c.id = aa.campaign_id
       LEFT JOIN academic_years ay ON ay.id = aa.academic_year_id
       LEFT JOIN branches b1 ON b1.id = COALESCE(aa.first_preference_branch_id, aa.target_branch_id)
       LEFT JOIN branches b2 ON b2.id = aa.second_preference_branch_id
       LEFT JOIN branches ab ON ab.id = aa.allocated_branch_id
       LEFT JOIN sections sec ON sec.id = COALESCE(aa.allocated_section_id, aa.preferred_section_id)
       WHERE aa.id = $1`,
      [applicationId]
    );
    if (!appRes.rows.length) throw ApiError.notFound('Application not found');

    const app = appRes.rows[0];
    // Strict ownership isolation for student/parent callers
    const role = String(actor?.role || '').toLowerCase();
    if (['student', 'parent'].includes(role)) {
      const userEmail = String(actor?.email || '').toLowerCase();
      if (app.applicant_email?.toLowerCase() !== userEmail && app.parent_email?.toLowerCase() !== userEmail) {
        throw ApiError.forbidden('You do not have permission to view another applicant record');
      }
    }

    const [docsRes, docHistRes, statusHistRes, decisionHistRes, interviewsRes, customValsRes, enrollRes, notifRes] = await Promise.all([
      query('SELECT * FROM admission_document_uploads WHERE application_id = $1 ORDER BY created_at DESC', [applicationId]),
      query('SELECT * FROM admission_document_verification_history WHERE application_id = $1 ORDER BY created_at DESC', [applicationId]),
      query('SELECT * FROM admission_status_history WHERE application_id = $1 ORDER BY created_at DESC', [applicationId]),
      query('SELECT * FROM admission_decision_history WHERE application_id = $1 ORDER BY created_at DESC', [applicationId]),
      query('SELECT * FROM admission_interviews WHERE application_id = $1 ORDER BY interview_date DESC', [applicationId]),
      query(
        `SELECT acfv.*, aff.field_name, aff.field_key, aff.field_type
         FROM admission_custom_field_values acfv
         JOIN admission_form_fields aff ON aff.id = acfv.form_field_id
         WHERE acfv.application_id = $1`,
        [applicationId]
      ),
      query('SELECT * FROM admission_enrollments WHERE application_id = $1 LIMIT 1', [applicationId]),
      query('SELECT * FROM admission_notifications WHERE application_id = $1 ORDER BY created_at DESC LIMIT 20', [applicationId]),
    ]);

    return {
      application: app,
      documents: docsRes.rows,
      documentHistory: docHistRes.rows,
      statusHistory: statusHistRes.rows,
      decisionHistory: decisionHistRes.rows,
      interviews: interviewsRes.rows,
      customFieldValues: customValsRes.rows,
      enrollment: enrollRes.rows[0] || null,
      notifications: notifRes.rows,
    };
  },

  async getSignedDocumentDownload(documentId) {
    const doc = (await query('SELECT * FROM admission_document_uploads WHERE id = $1', [documentId])).rows[0];
    if (!doc) throw ApiError.notFound('Uploaded document not found');

    const signedToken = crypto.randomBytes(20).toString('hex');
    return {
      documentId: doc.id,
      applicationId: doc.application_id,
      originalFilename: doc.original_filename,
      mimeType: doc.mime_type,
      storageBucket: doc.storage_bucket || 'erp-private',
      storagePath: doc.storage_path,
      signedToken,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };
  },

  async verifyDocument(documentId, payload, actor) {
    const status = payload.verificationStatus;
    if (['REJECTED', 'RESUBMISSION_REQUIRED'].includes(status) && !String(payload.remarks || '').trim()) {
      throw ApiError.badRequest('Verification remarks / rejection reason is required when rejecting or requesting resubmission', 'REASON_REQUIRED');
    }

    const result = await withTransaction(async (client) => {
      const docMeta = (await client.query('SELECT application_id FROM admission_document_uploads WHERE id = $1', [documentId])).rows[0];
      if (!docMeta) throw ApiError.notFound('Document not found');

      // Consistent lock order: lock application parent BEFORE child document row to prevent concurrent verify deadlocks
      const app = (await client.query('SELECT * FROM admission_applications WHERE id = $1 FOR UPDATE', [docMeta.application_id])).rows[0];
      const doc = (await client.query('SELECT * FROM admission_document_uploads WHERE id = $1 FOR UPDATE', [documentId])).rows[0];

      const updDoc = (
        await client.query(
          `UPDATE admission_document_uploads
           SET verification_status = $2::varchar,
               rejection_reason = CASE WHEN $2::text IN ('REJECTED','RESUBMISSION_REQUIRED') THEN NULLIF($3::text,'') ELSE NULL END,
               reviewed_by = $4,
               reviewed_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [documentId, status, payload.remarks || '', actor?.id || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO admission_document_verification_history (
           document_id, application_id, document_type, verification_status, verified_by, verified_by_name, rejection_reason
         ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [doc.id, doc.application_id, doc.document_type, status, actor?.id || null, actor?.name || actor?.email || 'Reviewer', payload.remarks || null]
      );

      // Recalculate overall application verification_status using LATEST upload per document type
      const allDocs = (
        await client.query('SELECT document_type, verification_status, created_at FROM admission_document_uploads WHERE application_id = $1 ORDER BY created_at DESC', [
          doc.application_id,
        ])
      ).rows;
      const latestByType = new Map();
      for (const d of allDocs) {
        const key = String(d.document_type || '').toLowerCase();
        if (!latestByType.has(key)) latestByType.set(key, d);
      }
      const latestDocs = Array.from(latestByType.values());

      let nextVerif = 'PENDING';
      if (latestDocs.some((d) => ['REJECTED', 'RESUBMISSION_REQUIRED'].includes(String(d.verification_status).toUpperCase()))) {
        nextVerif = 'ACTION_REQUIRED';
      } else if (latestDocs.length > 0 && latestDocs.every((d) => String(d.verification_status).toUpperCase() === 'VERIFIED')) {
        nextVerif = 'VERIFIED';
      }

      await client.query(
        `UPDATE admission_applications
         SET verification_status = $2::varchar,
             status = CASE WHEN $2::text = 'ACTION_REQUIRED' AND UPPER(status) IN ('SUBMITTED','UNDER_REVIEW') THEN 'CORRECTION_REQUIRED' ELSE status END,
             correction_instructions = CASE WHEN $2::text = 'ACTION_REQUIRED' THEN COALESCE(NULLIF($3::text,''), correction_instructions) ELSE correction_instructions END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [doc.application_id, nextVerif, payload.remarks || '']
      );

      await client.query(
        `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
         VALUES ('admission_document_uploads', $1, $2, $3, $4)`,
        [doc.id, `DOCUMENT_${status}`, actor?.id || null, JSON.stringify({ applicationId: doc.application_id, remarks: payload.remarks })]
      );

      return { document: updDoc, application: app, nextVerif };
    });

    invalidateAdmissionCaches();

    const to = result.application.applicant_email || result.application.parent_email;
    if (to && ['REJECTED', 'RESUBMISSION_REQUIRED', 'VERIFIED'].includes(status)) {
      await dispatchAdmissionNotification({
        applicationId: result.application.id,
        to,
        type: status === 'VERIFIED' ? 'DOCUMENTS_ACCEPTED' : 'DOCUMENTS_REJECTED',
        subject: `Document Update (${result.application.application_number}): ${status}`,
        bodyText:
          status === 'VERIFIED'
            ? `Your document (${result.document.document_type}) has been verified.`
            : `Action needed on document (${result.document.document_type}): ${payload.remarks}`,
        actorId: actor?.id || null,
      });
    }

    return { document: result.document, applicationVerificationStatus: result.nextVerif };
  },

  async applyDecision(applicationId, action, payload, actor) {
    const act = String(action).toUpperCase();
    const reasonText = (payload.reason || payload.remarks || payload.instructions || '').trim();

    if (['REJECT', 'REQUEST_CORRECTION'].includes(act) && !reasonText) {
      throw ApiError.badRequest(`A clear reason/instruction is mandatory for ${act}`, 'REASON_REQUIRED');
    }

    const res = await withTransaction(async (client) => {
      const app = (
        await client.query(
          `SELECT aa.*, b.code AS branch_code, ay.name AS academic_year_name
           FROM admission_applications aa
           LEFT JOIN branches b ON b.id = COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id)
           LEFT JOIN academic_years ay ON ay.id = aa.academic_year_id
           WHERE aa.id = $1 FOR UPDATE OF aa`,
          [applicationId]
        )
      ).rows[0];
      if (!app) throw ApiError.notFound('Application not found');

      if (String(app.status).toUpperCase() === 'ENROLLED' && act !== 'NOTE') {
        throw ApiError.badRequest('Enrolled applications cannot transition backward', 'ALREADY_ENROLLED');
      }

      const settings = (await client.query('SELECT * FROM admission_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
      const actorRole = String(actor?.role || '').toLowerCase();

      if (act === 'APPROVE') {
        // Mandatory doc verification guard
        if (settings.require_mandatory_docs_before_approve !== false && !(payload.bypassDocGuard && ['chairman', 'super_admin'].includes(actorRole))) {
          const reqDocs = (
            await client.query('SELECT * FROM admission_document_requirements WHERE campaign_id = $1 AND is_active = TRUE AND is_required = TRUE', [
              app.campaign_id,
            ])
          ).rows;
          const uploads = (
            await client.query('SELECT * FROM admission_document_uploads WHERE application_id = $1 ORDER BY created_at DESC', [applicationId])
          ).rows;
          const latestMap = new Map();
          for (const u of uploads) {
            const k = String(u.document_type || '').toLowerCase();
            if (!latestMap.has(k)) latestMap.set(k, u);
          }
          const latestUploads = Array.from(latestMap.values());

          if (latestUploads.some((u) => ['REJECTED', 'RESUBMISSION_REQUIRED', 'PENDING'].includes(String(u.verification_status).toUpperCase()))) {
            throw ApiError.badRequest(
              'All uploaded documents must be verified before approval unless Chairman override is applied',
              'DOCUMENTS_NOT_VERIFIED'
            );
          }
          for (const reqDoc of reqDocs) {
            const match = latestUploads.find(
              (u) =>
                (u.document_requirement_id === reqDoc.id || String(u.document_type).toLowerCase() === reqDoc.document_key.toLowerCase()) &&
                String(u.verification_status).toUpperCase() === 'VERIFIED'
            );
            if (!match) {
              throw ApiError.badRequest(`Mandatory document "${reqDoc.document_name}" is missing or unverified`, 'MANDATORY_DOCUMENT_UNVERIFIED');
            }
          }
        }

        // Capacity check in campaign branch configuration
        const targetBranch = payload.allocatedBranchId || app.allocated_branch_id || app.first_preference_branch_id || app.target_branch_id;
        if (app.campaign_id && targetBranch) {
          const bc = (
            await client.query(
              'SELECT * FROM admission_branch_configurations WHERE campaign_id = $1 AND branch_id = $2 FOR UPDATE',
              [app.campaign_id, targetBranch]
            )
          ).rows[0];
          if (bc) {
            const used = (
              await client.query(
                `SELECT COUNT(*)::int AS cnt FROM admission_applications
                 WHERE campaign_id = $1 AND COALESCE(allocated_branch_id, first_preference_branch_id, target_branch_id) = $2
                   AND id <> $3 AND is_archived = FALSE AND UPPER(COALESCE(status,'')) IN ('APPROVED','ENROLLED')`,
                [app.campaign_id, targetBranch, applicationId]
              )
            ).rows[0].cnt;
            if (used >= Number(bc.admission_capacity)) {
              throw ApiError.conflict(`Branch seat capacity (${bc.admission_capacity}) has been reached`, 'CAMPAIGN_BRANCH_CAPACITY_FULL');
            }
          }
        }
      }

      const statusMap = {
        UNDER_REVIEW: 'UNDER_REVIEW',
        SHORTLIST: 'SHORTLISTED',
        APPROVE: 'APPROVED',
        REJECT: 'REJECTED',
        REQUEST_CORRECTION: 'CORRECTION_REQUIRED',
        WAITLIST: 'WAITLISTED',
      };
      const nextStatus = statusMap[act] || app.status;
      const targetBranch = payload.allocatedBranchId || app.allocated_branch_id || app.first_preference_branch_id || app.target_branch_id;
      const targetSection = payload.allocatedSectionId || app.allocated_section_id || app.preferred_section_id || null;

      const upd = (
        await client.query(
          `UPDATE admission_applications
           SET status = $2::varchar,
               allocated_branch_id = COALESCE($3, allocated_branch_id),
               allocated_section_id = COALESCE($4, allocated_section_id),
               scholarship_percentage = COALESCE($5, scholarship_percentage),
               internal_remarks = COALESCE(NULLIF($6,''), internal_remarks),
               rejection_reason = CASE WHEN $2::text = 'REJECTED' THEN $7 ELSE rejection_reason END,
               correction_instructions = CASE WHEN $2::text = 'CORRECTION_REQUIRED' THEN $7 ELSE correction_instructions END,
               reviewed_by = $8,
               reviewed_at = CURRENT_TIMESTAMP,
               approved_by = CASE WHEN $2::text = 'APPROVED' THEN $8 ELSE approved_by END,
               approved_at = CASE WHEN $2::text = 'APPROVED' THEN CURRENT_TIMESTAMP ELSE approved_at END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [
            applicationId,
            nextStatus,
            act === 'APPROVE' || act === 'SHORTLIST' ? targetBranch : null,
            targetSection,
            payload.scholarshipPercentage ?? null,
            payload.remarks || '',
            reasonText,
            actor?.id || null,
          ]
        )
      ).rows[0];

      if (act === 'REQUEST_CORRECTION' && payload.documentId) {
        await client.query(
          `UPDATE admission_document_uploads SET verification_status = 'RESUBMISSION_REQUIRED', rejection_reason = $2 WHERE id = $1`,
          [payload.documentId, reasonText]
        );
      }

      if (act === 'WAITLIST') {
        await client.query(
          `INSERT INTO admission_waitlist_entries (application_id, branch_id, position, score, valid_until, status)
           VALUES ($1,$2,$3,$4,$5,'active')
           ON CONFLICT (application_id) DO UPDATE SET branch_id = EXCLUDED.branch_id, position = EXCLUDED.position, valid_until = EXCLUDED.valid_until, status = 'active'`,
          [applicationId, targetBranch, payload.waitlistPosition || 1, app.previous_percentage || null, payload.waitlistValidUntil || null]
        );
      }

      await client.query(
        `INSERT INTO admission_status_history (application_id, previous_status, new_status, changed_by, reason)
         VALUES ($1,$2,$3,$4,$5)`,
        [applicationId, app.status, nextStatus, actor?.id || null, reasonText || act]
      );

      await client.query(
        `INSERT INTO admission_decision_history (
           application_id, action, from_status, to_status, decided_by, decided_by_role, decided_by_name,
           reason, rejection_category, correction_instructions, allocated_branch_id, allocated_section_id, scholarship_percentage
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          applicationId,
          act.toLowerCase(),
          app.status,
          nextStatus,
          actor?.id || null,
          actor?.role || 'chairman',
          actor?.name || actor?.email || 'Administrator',
          reasonText || act,
          act === 'REJECT' ? payload.rejectionCategory || 'criteria_unmet' : null,
          act === 'REQUEST_CORRECTION' ? reasonText : null,
          targetBranch,
          targetSection,
          payload.scholarshipPercentage || 0,
        ]
      );

      await client.query(
        `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
         VALUES ('admission_applications', $1, $2, $3, $4)`,
        [applicationId, `APPLICATION_${nextStatus}`, actor?.id || null, JSON.stringify({ previousStatus: app.status, nextStatus, reason: reasonText })]
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: `ADMISSION_${nextStatus}`,
        module: 'admissions',
        entityType: 'ADMISSION_APPLICATION',
        entityId: applicationId,
        previousValues: { status: app.status },
        newValues: { status: nextStatus, branchId: targetBranch, sectionId: targetSection },
        reason: reasonText || act,
        client,
      });

      return { application: upd, nextStatus, branchCode: app.branch_code, academicYearName: app.academic_year_name, settings };
    });

    invalidateAdmissionCaches();

    const to = res.application.applicant_email || res.application.parent_email;
    const tplMap = res.settings?.email_templates || {};
    if (to && ['SHORTLISTED', 'APPROVED', 'REJECTED', 'CORRECTION_REQUIRED'].includes(res.nextStatus)) {
      const key = res.nextStatus === 'CORRECTION_REQUIRED' ? 'correction' : res.nextStatus.toLowerCase();
      const tpl = tplMap[key] || `Your admission application {{applicationNumber}} status is now ${res.nextStatus}.`;
      await dispatchAdmissionNotification({
        applicationId,
        to,
        type: `APPLICATION_${res.nextStatus}`,
        subject: `Admission Update (${res.application.application_number}): ${res.nextStatus}`,
        bodyText: formatTemplate(tpl, {
          applicationNumber: res.application.application_number,
          branch: res.branchCode || '',
          academicYear: res.academicYearName || '',
          reason: reasonText,
        }),
        actorId: actor?.id || null,
      });
    }

    return res.application;
  },

  async scheduleInterview(applicationId, payload, actor) {
    const row = await withTransaction(async (client) => {
      const app = (await client.query('SELECT * FROM admission_applications WHERE id = $1 FOR UPDATE', [applicationId])).rows[0];
      if (!app) throw ApiError.notFound('Application not found');

      const ins = (
        await client.query(
          `INSERT INTO admission_interviews (
             application_id, campaign_id, interview_date, interview_time, venue_or_link, location,
             interviewer_id, interviewer_name, interview_status, attendance_status, comments
           ) VALUES ($1,$2,$3::date,$4::time,$5,$5,$6,$7,'SCHEDULED','pending',$8) RETURNING *`,
          [
            applicationId,
            app.campaign_id,
            payload.interviewDate,
            payload.interviewTime || '10:00',
            payload.location,
            payload.interviewerId || actor?.id || null,
            payload.interviewerName || actor?.name || 'Admissions Panel',
            payload.remarks || null,
          ]
        )
      ).rows[0];

      await client.query("UPDATE admission_applications SET status = 'INTERVIEW_SCHEDULED', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [
        applicationId,
      ]);
      await client.query(
        `INSERT INTO admission_status_history (application_id, previous_status, new_status, changed_by, reason)
         VALUES ($1,$2,'INTERVIEW_SCHEDULED',$3,$4)`,
        [applicationId, app.status, actor?.id || null, `Interview scheduled for ${payload.interviewDate} at ${payload.location}`]
      );

      return { interview: ins, app };
    });

    invalidateAdmissionCaches();

    const to = row.app.applicant_email || row.app.parent_email;
    if (to) {
      await dispatchAdmissionNotification({
        applicationId,
        to,
        type: 'INTERVIEW_SCHEDULED',
        subject: `Interview Scheduled — ${row.app.application_number}`,
        bodyText: `Your admission interview is scheduled on ${payload.interviewDate} at ${payload.interviewTime || '10:00'}. Venue/Link: ${payload.location}`,
        actorId: actor?.id || null,
      });
    }

    return row.interview;
  },

  async listInterviews({ campaignId = null, status = null } = {}) {
    const res = await query(
      `SELECT ai.*, aa.application_number, aa.applicant_name, aa.applicant_phone, aa.status AS application_status,
              b.code AS branch_code
       FROM admission_interviews ai
       JOIN admission_applications aa ON aa.id = ai.application_id
       LEFT JOIN branches b ON b.id = COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id)
       WHERE ($1::int IS NULL OR ai.campaign_id = $1)
         AND ($2::text IS NULL OR UPPER(COALESCE(ai.interview_status,'')) = UPPER($2))
       ORDER BY ai.interview_date DESC, ai.interview_time ASC`,
      [campaignId ? Number(campaignId) : null, status || null]
    );
    return res.rows;
  },

  async updateInterview(interviewId, payload, actor) {
    const res = await query(
      `UPDATE admission_interviews
       SET interview_status = COALESCE($2, interview_status),
           attendance_status = COALESCE($3, attendance_status),
           score = COALESCE($4, score),
           recommendation = COALESCE($5, recommendation),
           comments = COALESCE($6, comments),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 RETURNING *`,
      [
        interviewId,
        payload.interviewStatus ?? null,
        payload.attendanceStatus ?? null,
        payload.score ?? null,
        payload.recommendation ?? null,
        payload.comments ?? payload.remarks ?? null,
      ]
    );
    if (!res.rows.length) throw ApiError.notFound('Interview record not found');
    invalidateAdmissionCaches();
    return res.rows[0];
  },

  // ------------------ Public OTP-Protected Status Tracking ------------------
  async requestTrackingOtp({ applicationNumber, contact }) {
    const app = (
      await query(
        `SELECT id, application_number, applicant_name, applicant_email, applicant_phone, father_phone, parent_email
         FROM admission_applications
         WHERE UPPER(TRIM(application_number)) = UPPER(TRIM($1)) AND is_archived = FALSE
         LIMIT 1`,
        [applicationNumber]
      )
    ).rows[0];
    if (!app) throw ApiError.notFound('Application not found with that application number', 'APPLICATION_NOT_FOUND');

    const cNorm = String(contact || '').trim().toLowerCase();
    const matches = [app.applicant_phone, app.father_phone, app.applicant_email, app.parent_email]
      .filter(Boolean)
      .some((v) => String(v).trim().toLowerCase() === cNorm);

    if (!matches) {
      throw ApiError.forbidden('Provided phone number or email does not match our application record', 'CONTACT_MISMATCH');
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');

    await query(
      `UPDATE admission_applications
       SET tracking_otp_hash = $2, tracking_otp_expires_at = CURRENT_TIMESTAMP + INTERVAL '15 minutes'
       WHERE id = $1`,
      [app.id, otpHash]
    );

    const to = app.applicant_email || app.parent_email;
    if (to) {
      await dispatchAdmissionNotification({
        applicationId: app.id,
        to,
        type: 'TRACKING_OTP',
        subject: `Verification Code for Application ${app.application_number}`,
        bodyText: `Your one-time verification code is ${otp}. Valid for 15 minutes.`,
      });
    }

    return {
      sent: true,
      applicationNumber: app.application_number,
      maskedContact: to ? to.replace(/(^.).*(@.*$)/, '$1***$2') : `***${String(app.applicant_phone).slice(-4)}`,
      // Never return raw OTP in production responses
      ...(env.NODE_ENV === 'test' ? { devOtp: otp } : {}),
    };
  },

  async verifyTrackingOtp({ applicationNumber, contact, otp }) {
    const app = (
      await query(
        `SELECT id, application_number, tracking_otp_hash, tracking_otp_expires_at,
                applicant_phone, father_phone, applicant_email, parent_email
         FROM admission_applications
         WHERE UPPER(TRIM(application_number)) = UPPER(TRIM($1)) AND is_archived = FALSE`,
        [applicationNumber]
      )
    ).rows[0];
    if (!app) throw ApiError.notFound('Application not found');

    const otpHash = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
    if (!app.tracking_otp_hash || app.tracking_otp_hash !== otpHash) {
      throw ApiError.unauthorized('Invalid verification code', 'INVALID_OTP');
    }
    if (!app.tracking_otp_expires_at || new Date(app.tracking_otp_expires_at) < new Date()) {
      throw ApiError.unauthorized('Verification code expired. Please request a new code.', 'OTP_EXPIRED');
    }

    await query('UPDATE admission_applications SET tracking_otp_hash = NULL WHERE id = $1', [app.id]);

    const trackingToken = jwt.sign(
      { scope: 'admission_tracking', applicationId: app.id, applicationNumber: app.application_number },
      env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    const statusPayload = await this.getPublicStatusByToken(trackingToken);
    return { trackingToken, ...statusPayload };
  },

  async getPublicStatusByToken(token) {
    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
      if (decoded.scope !== 'admission_tracking') throw new Error('Invalid scope');
    } catch {
      throw ApiError.unauthorized('Invalid or expired tracking session', 'INVALID_TRACKING_TOKEN');
    }

    // Explicitly select SAFE public columns only (never internal_remarks or review_notes or other records!)
    const appRes = await query(
      `SELECT aa.id, aa.application_number, aa.applicant_name, aa.status, aa.verification_status,
              aa.payment_status, aa.application_fee_amount, aa.submitted_at, aa.correction_instructions,
              aa.enrolled_admission_number, aa.enrolled_at,
              c.title AS campaign_title, ay.name AS academic_year_name,
              b.code AS branch_code, b.name AS branch_name
       FROM admission_applications aa
       LEFT JOIN admission_campaigns c ON c.id = aa.campaign_id
       LEFT JOIN academic_years ay ON ay.id = aa.academic_year_id
       LEFT JOIN branches b ON b.id = COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id)
       WHERE aa.id = $1`,
      [decoded.applicationId]
    );
    if (!appRes.rows.length) throw ApiError.notFound('Application not found');

    const [docsRes, histRes, intRes] = await Promise.all([
      query(
        `SELECT id, document_type, original_filename, verification_status, rejection_reason, created_at
         FROM admission_document_uploads WHERE application_id = $1 ORDER BY created_at DESC`,
        [decoded.applicationId]
      ),
      query(
        `SELECT new_status, created_at FROM admission_status_history WHERE application_id = $1 ORDER BY created_at ASC`,
        [decoded.applicationId]
      ),
      query(
        `SELECT interview_date, interview_time, location, interview_status
         FROM admission_interviews WHERE application_id = $1 ORDER BY interview_date DESC LIMIT 3`,
        [decoded.applicationId]
      ),
    ]);

    return {
      application: appRes.rows[0],
      documents: docsRes.rows,
      timeline: histRes.rows,
      interviews: intRes.rows,
    };
  },

  async listNotifications({ applicationId = null, status = null, page = 1, limit = 50 } = {}) {
    const res = await query(
      `SELECT an.*, aa.application_number, aa.applicant_name
       FROM admission_notifications an
       LEFT JOIN admission_applications aa ON aa.id = an.application_id
       WHERE ($1::uuid IS NULL OR an.application_id = $1)
         AND ($2::text IS NULL OR UPPER(an.delivery_status) = UPPER($2))
       ORDER BY an.created_at DESC
       LIMIT $3 OFFSET $4`,
      [applicationId || null, status || null, Number(limit) || 50, ((Number(page) || 1) - 1) * (Number(limit) || 50)]
    );
    return res.rows;
  },

  async retryNotification(notificationId, actor) {
    const n = (await query('SELECT * FROM admission_notifications WHERE id = $1', [notificationId])).rows[0];
    if (!n) throw ApiError.notFound('Notification record not found');
    return dispatchAdmissionNotification({
      applicationId: n.application_id,
      to: n.recipient_email,
      type: n.notification_type,
      subject: n.subject,
      bodyText: n.body_preview || 'Admission status update',
      actorId: actor?.id || null,
    });
  },

  async getReports({ reportType = 'summary', academicYearId = null, campaignId = null, branchId = null, startDate = null, endDate = null } = {}) {
    const params = [
      academicYearId ? Number(academicYearId) : null,
      campaignId ? Number(campaignId) : null,
      branchId ? Number(branchId) : null,
      startDate || null,
      endDate || null,
    ];

    if (reportType === 'branch-wise') {
      return (
        await query(
          `SELECT b.id AS branch_id, b.code AS branch_code, b.name AS branch_name,
                  COUNT(aa.id)::int AS total_applications,
                  COUNT(aa.id) FILTER (WHERE UPPER(aa.status) = 'SUBMITTED')::int AS submitted,
                  COUNT(aa.id) FILTER (WHERE UPPER(aa.status) = 'SHORTLISTED')::int AS shortlisted,
                  COUNT(aa.id) FILTER (WHERE UPPER(aa.status) = 'APPROVED')::int AS approved,
                  COUNT(aa.id) FILTER (WHERE UPPER(aa.status) = 'REJECTED')::int AS rejected,
                  COUNT(aa.id) FILTER (WHERE UPPER(aa.status) = 'ENROLLED')::int AS enrolled
           FROM branches b
           LEFT JOIN admission_applications aa ON COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id) = b.id
             AND aa.is_archived = FALSE
             AND ($1::int IS NULL OR aa.academic_year_id = $1)
             AND ($2::int IS NULL OR aa.campaign_id = $2)
             AND ($4::date IS NULL OR COALESCE(aa.submitted_at, aa.created_at)::date >= $4::date)
             AND ($5::date IS NULL OR COALESCE(aa.submitted_at, aa.created_at)::date <= $5::date)
           WHERE b.is_deleted = FALSE AND ($3::int IS NULL OR b.id = $3)
           GROUP BY b.id, b.code, b.name, b.display_order
           ORDER BY b.display_order ASC`,
          params
        )
      ).rows;
    }

    if (reportType === 'year-wise') {
      return (
        await query(
          `SELECT ay.id, ay.name AS academic_year,
                  COUNT(aa.id)::int AS total_applications,
                  COUNT(aa.id) FILTER (WHERE UPPER(aa.status) = 'APPROVED')::int AS approved,
                  COUNT(aa.id) FILTER (WHERE UPPER(aa.status) = 'ENROLLED')::int AS enrolled,
                  COUNT(aa.id) FILTER (WHERE UPPER(aa.status) = 'REJECTED')::int AS rejected
           FROM academic_years ay
           LEFT JOIN admission_applications aa ON aa.academic_year_id = ay.id AND aa.is_archived = FALSE
           WHERE COALESCE(ay.is_archived, FALSE) = FALSE
           GROUP BY ay.id, ay.name, ay.start_date
           ORDER BY ay.start_date DESC`
        )
      ).rows;
    }

    if (reportType === 'payments') {
      return (
        await query(
          `SELECT aa.application_number, aa.applicant_name, aa.application_fee_amount, aa.payment_status,
                  aa.payment_method, aa.payment_reference, aa.receipt_number, aa.payment_date,
                  b.code AS branch_code, ay.name AS academic_year_name
           FROM admission_applications aa
           LEFT JOIN branches b ON b.id = COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id)
           LEFT JOIN academic_years ay ON ay.id = aa.academic_year_id
           WHERE aa.is_archived = FALSE
             AND ($1::int IS NULL OR aa.academic_year_id = $1)
             AND ($2::int IS NULL OR aa.campaign_id = $2)
             AND ($3::int IS NULL OR COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id) = $3)
             AND ($4::date IS NULL OR COALESCE(aa.payment_date, aa.created_at)::date >= $4::date)
             AND ($5::date IS NULL OR COALESCE(aa.payment_date, aa.created_at)::date <= $5::date)
           ORDER BY aa.payment_date DESC NULLS LAST, aa.created_at DESC
           LIMIT 300`,
          params
        )
      ).rows;
    }

    return (
      await query(
        `SELECT aa.application_number, aa.applicant_name, aa.father_name, aa.father_phone,
                aa.status, aa.verification_status, aa.payment_status, aa.submitted_at,
                aa.enrolled_admission_number, b.code AS branch_code, ay.name AS academic_year_name
         FROM admission_applications aa
         LEFT JOIN branches b ON b.id = COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id)
         LEFT JOIN academic_years ay ON ay.id = aa.academic_year_id
         WHERE aa.is_archived = FALSE
           AND ($1::int IS NULL OR aa.academic_year_id = $1)
           AND ($2::int IS NULL OR aa.campaign_id = $2)
           AND ($3::int IS NULL OR COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id) = $3)
           AND ($4::date IS NULL OR COALESCE(aa.submitted_at, aa.created_at)::date >= $4::date)
           AND ($5::date IS NULL OR COALESCE(aa.submitted_at, aa.created_at)::date <= $5::date)
         ORDER BY aa.created_at DESC
         LIMIT 500`,
        params
      )
    ).rows;
  },
};
