import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import { cache as globalCache } from '../../utils/cache.js';

const CACHE_KEY_PREFIX = 'admissions:';
export function invalidateAdmissionCaches() {
  globalCache.invalidatePrefix(CACHE_KEY_PREFIX);
}

export const AdmissionCampaignService = {
  async getReferenceOptions() {
    const [ayRes, brRes, secRes, feeRes, setRes, admSetRes, seqRes] = await Promise.all([
      query(
        `SELECT id, name, code, start_date, end_date, status, is_current
         FROM academic_years
         WHERE COALESCE(is_archived, FALSE) = FALSE
         ORDER BY is_current DESC, start_date DESC, id DESC`
      ),
      query(
        `SELECT b.id, b.code, b.name, b.description, b.is_active, b.status,
                COALESCE(b.seat_capacity, 120) AS default_capacity,
                json_agg(
                  json_build_object(
                    'academic_year_id', byc.academic_year_id,
                    'is_available', byc.is_available,
                    'is_admission_open', byc.is_admission_open,
                    'admission_capacity', byc.admission_capacity,
                    'total_capacity', byc.total_capacity
                  )
                ) FILTER (WHERE byc.id IS NOT NULL) AS year_configs
         FROM branches b
         LEFT JOIN branch_year_configurations byc ON byc.branch_id = b.id
         WHERE b.is_deleted = FALSE
         GROUP BY b.id
         ORDER BY b.display_order ASC, b.id ASC`
      ),
      query(
        `SELECT s.id, s.code, s.name, s.branch_id, s.academic_year_id, s.year_id, s.status, s.is_active,
                COALESCE(sc.admission_seat_capacity, sc.maximum_capacity, s.max_capacity, 60) AS max_admission_capacity,
                (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active') AS active_enrolled
         FROM sections s
         LEFT JOIN section_configurations sc ON sc.section_id = s.id
         WHERE COALESCE(s.is_deleted, FALSE) = FALSE AND UPPER(COALESCE(s.status,'ACTIVE')) <> 'ARCHIVED'
         ORDER BY s.branch_id, s.display_order ASC, s.name ASC`
      ),
      query(
        `SELECT id, code, name, academic_year_id, branch_id, year_id, total_amount, admission_type, is_active
         FROM fee_structures
         WHERE is_active = TRUE
         ORDER BY name ASC`
      ),
      query('SELECT * FROM college_settings ORDER BY id ASC LIMIT 1'),
      query('SELECT * FROM admission_settings WHERE institution_id = 1 LIMIT 1'),
      query(
        `SELECT ans.*, ay.name AS academic_year_name
         FROM admission_number_sequences ans
         JOIN academic_years ay ON ay.id = ans.academic_year_id
         ORDER BY ay.start_date DESC`
      ),
    ]);

    return {
      academicYears: ayRes.rows,
      branches: brRes.rows,
      sections: secRes.rows,
      feeStructures: feeRes.rows,
      collegeSettings: setRes.rows[0] || { college_name: 'College Management Institution' },
      admissionSettings: admSetRes.rows[0] || {},
      numberSequences: seqRes.rows,
    };
  },

  async getDashboardAnalytics(academicYearId = null) {
    const ayId = academicYearId ? Number(academicYearId) : null;
    const cacheKey = `${CACHE_KEY_PREFIX}dash:${ayId || 'all'}`;
    const cached = globalCache.get(cacheKey);
    if (cached) return cached;

    const [
      kpiRes,
      seatRes,
      byBranchRes,
      byYearRes,
      dailyRes,
      branchUtilRes,
      paymentRes,
      recentRes,
    ] = await Promise.all([
      query(
        `SELECT
           COUNT(*)::int AS total_applications,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(status,'')) IN ('SUBMITTED', 'NEW') AND created_at >= CURRENT_TIMESTAMP - INTERVAL '14 days')::int AS new_applications,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(status,'')) IN ('SUBMITTED', 'UNDER_REVIEW', 'DOCUMENTS_PENDING', 'CORRECTION_REQUIRED') OR UPPER(COALESCE(verification_status,'')) = 'PENDING')::int AS pending_verification,
           (SELECT COUNT(DISTINCT adu.application_id)::int
            FROM admission_document_uploads adu
            JOIN admission_applications a2 ON a2.id = adu.application_id
            WHERE a2.is_archived = FALSE AND ($1::int IS NULL OR a2.academic_year_id = $1)
              AND UPPER(COALESCE(adu.verification_status,'PENDING')) IN ('PENDING','RESUBMISSION_REQUIRED')) AS docs_awaiting_review,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(status,'')) IN ('SHORTLISTED', 'INTERVIEW_SCHEDULED'))::int AS shortlisted_applicants,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(status,'')) IN ('APPROVED', 'OFFER_ISSUED', 'OFFER_ACCEPTED', 'ENROLLED'))::int AS approved_admissions,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(status,'')) = 'REJECTED')::int AS rejected_applications,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(status,'')) = 'WAITLISTED')::int AS waitlisted_applicants,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(status,'')) = 'ENROLLED')::int AS enrolled_count
         FROM admission_applications
         WHERE is_archived = FALSE
           AND ($1::int IS NULL OR academic_year_id = $1)`,
        [ayId]
      ),
      query(
        `SELECT
           COALESCE(SUM(abc.admission_capacity), 0)::int AS total_configured_seats,
           (SELECT COUNT(*)::int FROM admission_applications aa
            WHERE aa.is_archived = FALSE AND UPPER(COALESCE(aa.status,'')) IN ('APPROVED','ENROLLED')
              AND ($1::int IS NULL OR aa.academic_year_id = $1)) AS seats_committed
         FROM admission_branch_configurations abc
         JOIN admission_campaigns c ON c.id = abc.campaign_id
         WHERE abc.is_available = TRUE
           AND UPPER(COALESCE(c.status,'')) IN ('PUBLISHED','PAUSED','OPEN')
           AND ($1::int IS NULL OR c.academic_year_id = $1)`,
        [ayId]
      ),
      query(
        `SELECT b.id AS branch_id, b.code AS branch_code, b.name AS branch_name,
                COUNT(aa.id)::int AS applications_count,
                COUNT(aa.id) FILTER (WHERE UPPER(COALESCE(aa.status,'')) IN ('APPROVED','ENROLLED'))::int AS approved_count,
                COUNT(aa.id) FILTER (WHERE UPPER(COALESCE(aa.status,'')) = 'ENROLLED')::int AS enrolled_count
         FROM branches b
         LEFT JOIN admission_applications aa ON COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id) = b.id
           AND aa.is_archived = FALSE AND ($1::int IS NULL OR aa.academic_year_id = $1)
         WHERE b.is_deleted = FALSE
         GROUP BY b.id, b.code, b.name, b.display_order
         ORDER BY b.display_order ASC, b.id ASC`,
        [ayId]
      ),
      query(
        `SELECT ay.id AS academic_year_id, ay.name AS academic_year_name,
                COUNT(aa.id)::int AS total,
                COUNT(aa.id) FILTER (WHERE UPPER(COALESCE(aa.status,'')) = 'ENROLLED')::int AS enrolled
         FROM academic_years ay
         LEFT JOIN admission_applications aa ON aa.academic_year_id = ay.id AND aa.is_archived = FALSE
         WHERE COALESCE(ay.is_archived, FALSE) = FALSE
         GROUP BY ay.id, ay.name, ay.start_date
         ORDER BY ay.start_date ASC`
      ),
      query(
        `SELECT TO_CHAR(COALESCE(submitted_at, created_at)::date, 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS submissions
         FROM admission_applications
         WHERE is_archived = FALSE
           AND ($1::int IS NULL OR academic_year_id = $1)
           AND COALESCE(submitted_at, created_at) >= CURRENT_DATE - INTERVAL '30 days'
         GROUP BY COALESCE(submitted_at, created_at)::date
         ORDER BY day ASC`,
        [ayId]
      ),
      query(
        `SELECT b.code AS branch_code, b.name AS branch_name,
                COALESCE(SUM(abc.admission_capacity), 0)::int AS total_seats,
                COUNT(DISTINCT aa.id) FILTER (WHERE UPPER(COALESCE(aa.status,'')) IN ('APPROVED','ENROLLED'))::int AS filled_seats
         FROM branches b
         LEFT JOIN admission_branch_configurations abc ON abc.branch_id = b.id AND abc.is_available = TRUE
         LEFT JOIN admission_campaigns c ON c.id = abc.campaign_id AND ($1::int IS NULL OR c.academic_year_id = $1)
         LEFT JOIN admission_applications aa ON COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id) = b.id
           AND aa.is_archived = FALSE AND ($1::int IS NULL OR aa.academic_year_id = $1)
         WHERE b.is_deleted = FALSE
         GROUP BY b.id, b.code, b.name, b.display_order
         ORDER BY b.display_order ASC`,
        [ayId]
      ),
      query(
        `SELECT
           COALESCE(SUM(CASE WHEN UPPER(COALESCE(payment_status,'')) = 'VERIFIED' OR application_fee_paid = TRUE THEN COALESCE(application_fee_amount, 0) ELSE 0 END), 0)::numeric(14,2) AS verified_collected,
           COALESCE(SUM(CASE WHEN UPPER(COALESCE(payment_status,'')) IN ('PENDING','SUBMITTED') THEN COALESCE(application_fee_amount, 0) ELSE 0 END), 0)::numeric(14,2) AS pending_verification_amount,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(payment_status,'')) = 'VERIFIED' OR application_fee_paid = TRUE)::int AS paid_count,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(payment_status,'UNPAID')) IN ('UNPAID','PENDING','SUBMITTED'))::int AS unpaid_or_pending_count
         FROM admission_applications
         WHERE is_archived = FALSE AND ($1::int IS NULL OR academic_year_id = $1)`,
        [ayId]
      ),
      query(
        `SELECT aa.id, aa.application_number, aa.applicant_name, aa.photo_url, aa.father_name, aa.father_phone,
                aa.status, aa.verification_status, aa.payment_status, aa.submitted_at, aa.created_at,
                b.code AS branch_code, b.name AS branch_name, ay.name AS academic_year_name
         FROM admission_applications aa
         LEFT JOIN branches b ON b.id = COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id)
         LEFT JOIN academic_years ay ON ay.id = aa.academic_year_id
         WHERE aa.is_archived = FALSE AND ($1::int IS NULL OR aa.academic_year_id = $1)
         ORDER BY COALESCE(aa.submitted_at, aa.created_at) DESC
         LIMIT 12`,
        [ayId]
      ),
    ]);

    const kpi = kpiRes.rows[0] || {};
    const seats = seatRes.rows[0] || { total_configured_seats: 0, seats_committed: 0 };
    const remainingSeats = Math.max(0, Number(seats.total_configured_seats || 0) - Number(seats.seats_committed || 0));
    const total = Number(kpi.total_applications || 0);
    const conversionRate = total > 0 ? Math.round((Number(kpi.enrolled_count || 0) / total) * 1000) / 10 : 0;

    const payload = {
      cards: {
        totalApplications: total,
        newApplications: Number(kpi.new_applications || 0),
        pendingVerification: Number(kpi.pending_verification || 0),
        documentsAwaitingReview: Number(kpi.docs_awaiting_review || 0),
        shortlistedApplicants: Number(kpi.shortlisted_applicants || 0),
        approvedAdmissions: Number(kpi.approved_admissions || 0),
        rejectedApplications: Number(kpi.rejected_applications || 0),
        waitlistedApplicants: Number(kpi.waitlisted_applicants || 0),
        enrolledCount: Number(kpi.enrolled_count || 0),
        remainingSeats,
        totalConfiguredSeats: Number(seats.total_configured_seats || 0),
      },
      charts: {
        applicationsByBranch: byBranchRes.rows,
        applicationsByAcademicYear: byYearRes.rows,
        dailySubmissions: dailyRes.rows,
        approvedVsRejected: [
          { label: 'Approved / Enrolled', count: Number(kpi.approved_admissions || 0) },
          { label: 'Rejected', count: Number(kpi.rejected_applications || 0) },
          { label: 'Waitlisted', count: Number(kpi.waitlisted_applicants || 0) },
          { label: 'Pending / Review', count: Number(kpi.pending_verification || 0) },
        ],
        branchSeatUtilization: branchUtilRes.rows.map((r) => ({
          ...r,
          remaining_seats: Math.max(0, Number(r.total_seats || 0) - Number(r.filled_seats || 0)),
          utilization_pct:
            Number(r.total_seats || 0) > 0
              ? Math.round((Number(r.filled_seats || 0) / Number(r.total_seats)) * 1000) / 10
              : 0,
        })),
        conversionRate,
        paymentCollection: paymentRes.rows[0] || {},
      },
      recentApplications: recentRes.rows,
    };

    globalCache.set(cacheKey, payload, 20000);
    return payload;
  },

  async listCampaigns({ status = null, academicYearId = null, includeArchived = false } = {}) {
    const res = await query(
      `SELECT c.*, ay.name AS academic_year_name, ay.code AS academic_year_code,
              COALESCE((SELECT SUM(abc.admission_capacity)::int FROM admission_branch_configurations abc WHERE abc.campaign_id = c.id AND abc.is_available = TRUE), 0) AS configured_seats,
              COALESCE((SELECT COUNT(*)::int FROM admission_applications aa WHERE aa.campaign_id = c.id AND aa.is_archived = FALSE), 0) AS applications_count,
              COALESCE((SELECT COUNT(*)::int FROM admission_applications aa WHERE aa.campaign_id = c.id AND aa.is_archived = FALSE AND UPPER(COALESCE(aa.status,'')) = 'ENROLLED'), 0) AS enrolled_count
       FROM admission_campaigns c
       JOIN academic_years ay ON ay.id = c.academic_year_id
       WHERE ($1::text IS NULL OR UPPER(c.status) = UPPER($1))
         AND ($2::int IS NULL OR c.academic_year_id = $2)
         AND ($3::boolean = TRUE OR (c.archived_at IS NULL AND UPPER(COALESCE(c.status,'')) <> 'ARCHIVED'))
       ORDER BY c.start_date DESC, c.id DESC`,
      [status || null, academicYearId ? Number(academicYearId) : null, Boolean(includeArchived)]
    );
    return res.rows;
  },

  async getCampaignById(campaignId) {
    const campRes = await query(
      `SELECT c.*, ay.name AS academic_year_name, ay.code AS academic_year_code
       FROM admission_campaigns c
       JOIN academic_years ay ON ay.id = c.academic_year_id
       WHERE c.id = $1`,
      [Number(campaignId)]
    );
    if (!campRes.rows.length) throw ApiError.notFound('Admission campaign not found');

    const [branchesRes, sectionsRes, fieldsRes, docsRes] = await Promise.all([
      query(
        `SELECT abc.*, b.code AS branch_code, b.name AS branch_name, b.description AS branch_description,
                COALESCE(byc.admission_capacity, b.seat_capacity, 120) AS authorized_branch_capacity,
                fs.name AS fee_structure_name, fs.total_amount AS fee_structure_total,
                (SELECT COUNT(*)::int FROM admission_applications aa
                 WHERE aa.campaign_id = abc.campaign_id
                   AND COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id) = abc.branch_id
                   AND aa.is_archived = FALSE AND UPPER(COALESCE(aa.status,'')) IN ('APPROVED','ENROLLED')) AS filled_seats
         FROM admission_branch_configurations abc
         JOIN branches b ON b.id = abc.branch_id
         LEFT JOIN admission_campaigns c ON c.id = abc.campaign_id
         LEFT JOIN branch_year_configurations byc ON byc.branch_id = abc.branch_id AND byc.academic_year_id = c.academic_year_id
         LEFT JOIN fee_structures fs ON fs.id = abc.application_fee_id
         WHERE abc.campaign_id = $1
         ORDER BY b.display_order ASC, b.id ASC`,
        [Number(campaignId)]
      ),
      query(
        `SELECT asc_t.*, s.code AS section_code, s.name AS section_name, s.branch_id, s.year_id,
                COALESCE(sc.admission_seat_capacity, sc.maximum_capacity, s.max_capacity, 60) AS authorized_section_capacity,
                (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active') AS current_students
         FROM admission_section_configurations asc_t
         JOIN sections s ON s.id = asc_t.section_id
         LEFT JOIN section_configurations sc ON sc.section_id = s.id
         WHERE asc_t.campaign_id = $1
         ORDER BY s.branch_id, s.display_order ASC, s.name ASC`,
        [Number(campaignId)]
      ),
      query(
        `SELECT * FROM admission_form_fields
         WHERE campaign_id = $1 AND is_active = TRUE
         ORDER BY display_order ASC, created_at ASC`,
        [Number(campaignId)]
      ),
      query(
        `SELECT * FROM admission_document_requirements
         WHERE campaign_id = $1 AND is_active = TRUE
         ORDER BY display_order ASC, created_at ASC`,
        [Number(campaignId)]
      ),
    ]);

    return {
      ...campRes.rows[0],
      branchConfigurations: branchesRes.rows,
      sectionConfigurations: sectionsRes.rows,
      formFields: fieldsRes.rows,
      documentRequirements: docsRes.rows,
    };
  },

  async createCampaign(payload, actor) {
    if (new Date(payload.endDate) < new Date(payload.startDate)) {
      throw ApiError.badRequest('Admission end date cannot be earlier than start date', 'INVALID_DATE_WINDOW');
    }

    const id = await withTransaction(async (client) => {
      const ayCheck = await client.query('SELECT id, name, code FROM academic_years WHERE id = $1', [payload.academicYearId]);
      if (!ayCheck.rows.length) throw ApiError.notFound('Selected academic year not found', 'ACADEMIC_YEAR_NOT_FOUND');

      const code = (payload.code || `ADM-${ayCheck.rows[0].code || payload.academicYearId}-${Date.now().toString().slice(-4)}`).toUpperCase();
      const dup = await client.query('SELECT id FROM admission_campaigns WHERE UPPER(code) = UPPER($1)', [code]);
      if (dup.rows.length) throw ApiError.conflict(`Campaign code "${code}" already exists`, 'DUPLICATE_CAMPAIGN_CODE');

      const isPublished = payload.status === 'PUBLISHED';
      const campIns = await client.query(
        `INSERT INTO admission_campaigns (
           institution_id, academic_year_id, campaign_name, title, code, description,
           start_date, end_date, opening_time, closing_time, status, is_published, published_at,
           scheduled_publish_at, application_fee, admission_fee, selection_method,
           requires_test, requires_interview, instructions, terms_and_conditions,
           contact_email, contact_phone, office_address, banner_url, brochure_url,
           prospectus_url, eligibility_document_url, show_seats_publicly,
           auto_create_student_account, payment_required, payment_deadline, refund_policy,
           created_by, updated_by
         ) VALUES (
           1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$33
         ) RETURNING *`,
        [
          payload.academicYearId,
          payload.campaignName || payload.title,
          payload.title,
          code,
          payload.description || null,
          payload.startDate,
          payload.endDate,
          payload.openingTime || null,
          payload.closingTime || null,
          payload.status || 'DRAFT',
          isPublished,
          isPublished ? new Date() : null,
          payload.scheduledPublishAt || null,
          payload.applicationFee ?? 500,
          payload.admissionFee ?? 5000,
          payload.selectionMethod || 'merit',
          Boolean(payload.requiresTest),
          Boolean(payload.requiresInterview),
          payload.instructions || null,
          payload.termsAndConditions || null,
          payload.contactEmail || null,
          payload.contactPhone || null,
          payload.officeAddress || null,
          payload.bannerUrl || null,
          payload.brochureUrl || null,
          payload.prospectusUrl || null,
          payload.eligibilityDocumentUrl || null,
          payload.showSeatsPublicly !== false,
          Boolean(payload.autoCreateStudentAccount),
          Boolean(payload.paymentRequired),
          payload.paymentDeadline || null,
          payload.refundPolicy || null,
          actor?.id || null,
        ]
      );
      const campaign = campIns.rows[0];

      await this._syncCampaignNestedTx(client, campaign, payload);

      await client.query(
        `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
         VALUES ('admission_campaigns', $1, 'CAMPAIGN_CREATED', $2, $3)`,
        [String(campaign.id), actor?.id || null, JSON.stringify({ code, title: campaign.title, status: campaign.status })]
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'ADMISSION_CAMPAIGN_CREATED',
        module: 'admissions',
        entityType: 'ADMISSION_CAMPAIGN',
        entityId: String(campaign.id),
        newValues: { code, title: campaign.title, academicYearId: payload.academicYearId, status: campaign.status },
        reason: 'Created admission campaign',
        client,
      });

      invalidateAdmissionCaches();
      return campaign.id;
    });
    return this.getCampaignById(id);
  },

  async updateCampaign(campaignId, payload, actor) {
    await withTransaction(async (client) => {
      const existing = (await client.query('SELECT * FROM admission_campaigns WHERE id = $1 FOR UPDATE', [Number(campaignId)])).rows[0];
      if (!existing) throw ApiError.notFound('Admission campaign not found');

      const nextStatus = payload.status || existing.status;
      const isPub = nextStatus === 'PUBLISHED';

      const upd = await client.query(
        `UPDATE admission_campaigns
         SET academic_year_id = COALESCE($2, academic_year_id),
             campaign_name = COALESCE($3, campaign_name),
             title = COALESCE($4, title),
             description = COALESCE($5, description),
             start_date = COALESCE($6, start_date),
             end_date = COALESCE($7, end_date),
             opening_time = COALESCE($8, opening_time),
             closing_time = COALESCE($9, closing_time),
             status = $10,
             is_published = $11,
             published_at = CASE WHEN $11 = TRUE AND published_at IS NULL THEN CURRENT_TIMESTAMP ELSE published_at END,
             application_fee = COALESCE($12, application_fee),
             admission_fee = COALESCE($13, admission_fee),
             selection_method = COALESCE($14, selection_method),
             requires_test = COALESCE($15, requires_test),
             requires_interview = COALESCE($16, requires_interview),
             instructions = COALESCE($17, instructions),
             terms_and_conditions = COALESCE($18, terms_and_conditions),
             contact_email = COALESCE($19, contact_email),
             contact_phone = COALESCE($20, contact_phone),
             office_address = COALESCE($21, office_address),
             banner_url = COALESCE($22, banner_url),
             brochure_url = COALESCE($23, brochure_url),
             prospectus_url = COALESCE($24, prospectus_url),
             eligibility_document_url = COALESCE($25, eligibility_document_url),
             show_seats_publicly = COALESCE($26, show_seats_publicly),
             payment_required = COALESCE($27, payment_required),
             payment_deadline = COALESCE($28, payment_deadline),
             refund_policy = COALESCE($29, refund_policy),
             updated_by = $30,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [
          Number(campaignId),
          payload.academicYearId ?? null,
          payload.campaignName ?? null,
          payload.title ?? null,
          payload.description ?? null,
          payload.startDate ?? null,
          payload.endDate ?? null,
          payload.openingTime ?? null,
          payload.closingTime ?? null,
          nextStatus,
          isPub,
          payload.applicationFee ?? null,
          payload.admissionFee ?? null,
          payload.selectionMethod ?? null,
          payload.requiresTest ?? null,
          payload.requiresInterview ?? null,
          payload.instructions ?? null,
          payload.termsAndConditions ?? null,
          payload.contactEmail ?? null,
          payload.contactPhone ?? null,
          payload.officeAddress ?? null,
          payload.bannerUrl ?? null,
          payload.brochureUrl ?? null,
          payload.prospectusUrl ?? null,
          payload.eligibilityDocumentUrl ?? null,
          payload.showSeatsPublicly ?? null,
          payload.paymentRequired ?? null,
          payload.paymentDeadline ?? null,
          payload.refundPolicy ?? null,
          actor?.id || null,
        ]
      );

      await this._syncCampaignNestedTx(client, upd.rows[0], payload);

      await client.query(
        `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
         VALUES ('admission_campaigns', $1, 'CAMPAIGN_UPDATED', $2, $3)`,
        [String(campaignId), actor?.id || null, JSON.stringify({ status: nextStatus })]
      );

      invalidateAdmissionCaches();
      return campaignId;
    });
    return this.getCampaignById(campaignId);
  },

  async _syncCampaignNestedTx(client, campaign, payload) {
    const campId = campaign.id;
    const ayId = campaign.academic_year_id;

    // 1. Branch configurations
    const branchMap = new Map();
    if (Array.isArray(payload.branchConfigurations)) {
      for (const bc of payload.branchConfigurations) {
        const br = (
          await client.query(
            `SELECT b.id, b.code, b.name, b.is_active,
                    COALESCE(byc.admission_capacity, b.seat_capacity, 120) AS authorized_capacity,
                    byc.is_available AS year_available
             FROM branches b
             LEFT JOIN branch_year_configurations byc ON byc.branch_id = b.id AND byc.academic_year_id = $2
             WHERE b.id = $1 AND b.is_deleted = FALSE`,
            [bc.branchId, ayId]
          )
        ).rows[0];
        if (!br) throw ApiError.notFound(`Branch #${bc.branchId} not found`, 'BRANCH_NOT_FOUND');
        if (!br.is_active || br.year_available === false) {
          throw ApiError.badRequest(`Branch "${br.code}" is inactive or unavailable for this academic year`, 'BRANCH_UNAVAILABLE');
        }
        if (bc.admissionCapacity > Number(br.authorized_capacity) && !payload.allowOverrideCapacity) {
          throw ApiError.badRequest(
            `Branch "${br.code}" admission capacity (${bc.admissionCapacity}) exceeds authorized capacity (${br.authorized_capacity})`,
            'CAPACITY_EXCEEDS_BRANCH_LIMIT'
          );
        }

        const up = await client.query(
          `INSERT INTO admission_branch_configurations (
             campaign_id, branch_id, admission_capacity, application_fee_id, application_fee_amount,
             available_study_levels, eligibility_rules, instructions, is_available
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (campaign_id, branch_id) DO UPDATE SET
             admission_capacity = EXCLUDED.admission_capacity,
             application_fee_id = EXCLUDED.application_fee_id,
             application_fee_amount = EXCLUDED.application_fee_amount,
             available_study_levels = EXCLUDED.available_study_levels,
             eligibility_rules = EXCLUDED.eligibility_rules,
             instructions = EXCLUDED.instructions,
             is_available = EXCLUDED.is_available
           RETURNING *`,
          [
            campId,
            bc.branchId,
            bc.admissionCapacity,
            bc.applicationFeeId || null,
            bc.applicationFeeAmount ?? null,
            JSON.stringify(bc.availableStudyLevels || [1, 2]),
            JSON.stringify(bc.eligibilityRules || {}),
            bc.instructions || null,
            bc.isAvailable !== false,
          ]
        );
        branchMap.set(Number(bc.branchId), up.rows[0]);

        // Keep legacy admission_seat_allocations synced cleanly
        const existSeat = await client.query(
          'SELECT id FROM admission_seat_allocations WHERE campaign_id = $1 AND branch_id = $2 AND year_id = 1',
          [campId, bc.branchId]
        );
        if (existSeat.rows.length) {
          await client.query('UPDATE admission_seat_allocations SET total_seats = $2, is_active = $3 WHERE id = $1', [
            existSeat.rows[0].id,
            bc.admissionCapacity,
            bc.isAvailable !== false,
          ]);
        } else {
          await client.query(
            `INSERT INTO admission_seat_allocations (campaign_id, branch_id, year_id, total_seats, filled_seats, is_active)
             VALUES ($1,$2,1,$3,0,$4)`,
            [campId, bc.branchId, bc.admissionCapacity, bc.isAvailable !== false]
          );
        }
      }
    }

    // 2. Section configurations
    if (Array.isArray(payload.sectionConfigurations)) {
      for (const scItem of payload.sectionConfigurations) {
        const sec = (
          await client.query(
            `SELECT s.*, COALESCE(sc.admission_seat_capacity, sc.maximum_capacity, s.max_capacity, 60) AS max_adm
             FROM sections s
             LEFT JOIN section_configurations sc ON sc.section_id = s.id
             WHERE s.id = $1 AND COALESCE(s.is_deleted, FALSE) = FALSE AND UPPER(COALESCE(s.status,'ACTIVE')) <> 'ARCHIVED'`,
            [scItem.sectionId]
          )
        ).rows[0];
        if (!sec) throw ApiError.notFound(`Section #${scItem.sectionId} not found or archived`);
        if (scItem.admissionCapacity > Number(sec.max_adm) && !payload.allowOverrideCapacity) {
          throw ApiError.badRequest(
            `Section "${sec.code}" admission capacity (${scItem.admissionCapacity}) exceeds section limit (${sec.max_adm})`,
            'CAPACITY_EXCEEDS_SECTION_LIMIT'
          );
        }
        const bcRow = branchMap.get(Number(sec.branch_id));
        await client.query(
          `INSERT INTO admission_section_configurations (campaign_id, branch_configuration_id, section_id, admission_capacity, is_available)
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (campaign_id, section_id) DO UPDATE SET
             branch_configuration_id = COALESCE(EXCLUDED.branch_configuration_id, admission_section_configurations.branch_configuration_id),
             admission_capacity = EXCLUDED.admission_capacity,
             is_available = EXCLUDED.is_available`,
          [campId, bcRow?.id || null, scItem.sectionId, scItem.admissionCapacity, scItem.isAvailable !== false]
        );
      }
    }

    // 3. Dynamic custom form fields
    if (Array.isArray(payload.formFields)) {
      for (const ff of payload.formFields) {
        await client.query(
          `INSERT INTO admission_form_fields (
             campaign_id, section_group, field_name, field_key, field_type, field_description,
             is_required, options, validation_rules, display_order, is_active
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE)
           ON CONFLICT (campaign_id, field_key) DO UPDATE SET
             section_group = EXCLUDED.section_group,
             field_name = EXCLUDED.field_name,
             field_type = EXCLUDED.field_type,
             field_description = EXCLUDED.field_description,
             is_required = EXCLUDED.is_required,
             options = EXCLUDED.options,
             validation_rules = EXCLUDED.validation_rules,
             display_order = EXCLUDED.display_order,
             is_active = TRUE`,
          [
            campId,
            ff.sectionGroup || 'additional',
            ff.fieldName,
            ff.fieldKey.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
            ff.fieldType,
            ff.fieldDescription || null,
            Boolean(ff.isRequired),
            JSON.stringify(ff.options || []),
            JSON.stringify(ff.validationRules || {}),
            Number(ff.displayOrder || 0),
          ]
        );
      }
    }

    // 4. Document requirements (seed sensible defaults if none specified on creation)
    if (Array.isArray(payload.documentRequirements)) {
      for (const dr of payload.documentRequirements) {
        await client.query(
          `INSERT INTO admission_document_requirements (
             campaign_id, document_key, document_name, description, is_required,
             verification_required, allowed_formats, maximum_file_size, allow_multiple, display_order, is_active
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE)
           ON CONFLICT (campaign_id, document_key) DO UPDATE SET
             document_name = EXCLUDED.document_name,
             description = EXCLUDED.description,
             is_required = EXCLUDED.is_required,
             verification_required = EXCLUDED.verification_required,
             allowed_formats = EXCLUDED.allowed_formats,
             maximum_file_size = EXCLUDED.maximum_file_size,
             allow_multiple = EXCLUDED.allow_multiple,
             display_order = EXCLUDED.display_order,
             is_active = TRUE`,
          [
            campId,
            dr.documentKey.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
            dr.documentName,
            dr.description || null,
            dr.isRequired !== false,
            dr.verificationRequired !== false,
            JSON.stringify(dr.allowedFormats || ['pdf', 'jpg', 'jpeg', 'png']),
            Number(dr.maximumFileSize || 5242880),
            Boolean(dr.allowMultiple),
            Number(dr.displayOrder || 0),
          ]
        );
      }
    }
  },

  async setCampaignStatus(campaignId, nextStatus, actor) {
    return withTransaction(async (client) => {
      const camp = (await client.query('SELECT * FROM admission_campaigns WHERE id = $1 FOR UPDATE', [Number(campaignId)])).rows[0];
      if (!camp) throw ApiError.notFound('Admission campaign not found');

      if (nextStatus === 'PUBLISHED') {
        const brCount = (
          await client.query('SELECT COUNT(*)::int AS cnt FROM admission_branch_configurations WHERE campaign_id = $1 AND is_available = TRUE', [camp.id])
        ).rows[0].cnt;
        if (brCount === 0) {
          throw ApiError.badRequest('Configure at least one available branch with seat capacity before publishing', 'CAMPAIGN_MISSING_BRANCHES');
        }
      }

      const upd = await client.query(
        `UPDATE admission_campaigns
         SET status = $2::varchar,
             is_published = ($2::text = 'PUBLISHED'),
             published_at = CASE WHEN $2::text = 'PUBLISHED' AND published_at IS NULL THEN CURRENT_TIMESTAMP ELSE published_at END,
             archived_at = CASE WHEN $2::text = 'ARCHIVED' THEN CURRENT_TIMESTAMP ELSE NULL END,
             updated_by = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [Number(campaignId), nextStatus, actor?.id || null]
      );

      await client.query(
        `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
         VALUES ('admission_campaigns', $1, $2, $3, $4)`,
        [String(campaignId), `CAMPAIGN_${nextStatus}`, actor?.id || null, JSON.stringify({ previousStatus: camp.status, newStatus: nextStatus })]
      );

      invalidateAdmissionCaches();
      return upd.rows[0];
    });
  },

  async getPublicActiveAdmissions() {
    const [collegeRes, settingsRes, campRes] = await Promise.all([
      query('SELECT * FROM college_settings ORDER BY id ASC LIMIT 1'),
      query('SELECT allow_public_applications FROM admission_settings WHERE institution_id = 1 LIMIT 1'),
      query(
        `SELECT c.*, ay.name AS academic_year_name, ay.code AS academic_year_code
         FROM admission_campaigns c
         JOIN academic_years ay ON ay.id = c.academic_year_id
         WHERE c.is_published = TRUE
           AND UPPER(COALESCE(c.status,'')) = 'PUBLISHED'
           AND c.archived_at IS NULL
         ORDER BY c.start_date ASC, c.id DESC`
      ),
    ]);

    const allowPublic = settingsRes.rows[0]?.allow_public_applications !== false;
    const college = collegeRes.rows[0] || { college_name: 'Junior College Portal' };
    if (!allowPublic || !campRes.rows.length) {
      return { active: false, college, campaigns: [] };
    }

    const enriched = await Promise.all(campRes.rows.map((c) => this.getCampaignById(c.id)));
    return {
      active: true,
      college,
      campaigns: enriched.map((c) => ({
        ...c,
        branchConfigurations: c.branchConfigurations.map((bc) => ({
          ...bc,
          remaining_seats: c.show_seats_publicly ? Math.max(0, Number(bc.admission_capacity || 0) - Number(bc.filled_seats || 0)) : null,
          filled_seats: c.show_seats_publicly ? bc.filled_seats : null,
          admission_capacity: c.show_seats_publicly ? bc.admission_capacity : null,
        })),
      })),
    };
  },

  async getSeatAvailability({ campaignId = null, academicYearId = null, branchId = null } = {}) {
    const [branchSeats, sectionSeats] = await Promise.all([
      query(
        `SELECT abc.*, c.title AS campaign_title, c.academic_year_id, ay.name AS academic_year_name,
                b.code AS branch_code, b.name AS branch_name,
                COALESCE((SELECT COUNT(*)::int FROM admission_applications aa
                          WHERE aa.campaign_id = abc.campaign_id
                            AND COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id) = abc.branch_id
                            AND aa.is_archived = FALSE), 0) AS applied_count,
                COALESCE((SELECT COUNT(*)::int FROM admission_applications aa
                          WHERE aa.campaign_id = abc.campaign_id
                            AND COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id) = abc.branch_id
                            AND aa.is_archived = FALSE AND UPPER(COALESCE(aa.status,'')) IN ('APPROVED','ENROLLED')), 0) AS committed_count,
                COALESCE((SELECT COUNT(*)::int FROM admission_applications aa
                          WHERE aa.campaign_id = abc.campaign_id
                            AND COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id) = abc.branch_id
                            AND aa.is_archived = FALSE AND UPPER(COALESCE(aa.status,'')) = 'ENROLLED'), 0) AS enrolled_count
         FROM admission_branch_configurations abc
         JOIN admission_campaigns c ON c.id = abc.campaign_id
         JOIN academic_years ay ON ay.id = c.academic_year_id
         JOIN branches b ON b.id = abc.branch_id
         WHERE c.archived_at IS NULL
           AND ($1::int IS NULL OR abc.campaign_id = $1)
           AND ($2::int IS NULL OR c.academic_year_id = $2)
           AND ($3::int IS NULL OR abc.branch_id = $3)
         ORDER BY ay.start_date DESC, b.display_order ASC`,
        [campaignId ? Number(campaignId) : null, academicYearId ? Number(academicYearId) : null, branchId ? Number(branchId) : null]
      ),
      query(
        `SELECT asc_t.*, c.title AS campaign_title, s.code AS section_code, s.name AS section_name,
                b.code AS branch_code, b.name AS branch_name,
                COALESCE((SELECT COUNT(*)::int FROM student_enrollments se WHERE se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active'), 0) AS active_students
         FROM admission_section_configurations asc_t
         JOIN admission_campaigns c ON c.id = asc_t.campaign_id
         JOIN sections s ON s.id = asc_t.section_id
         JOIN branches b ON b.id = s.branch_id
         WHERE c.archived_at IS NULL
           AND ($1::int IS NULL OR asc_t.campaign_id = $1)
           AND ($2::int IS NULL OR c.academic_year_id = $2)
           AND ($3::int IS NULL OR s.branch_id = $3)
         ORDER BY b.display_order ASC, s.name ASC`,
        [campaignId ? Number(campaignId) : null, academicYearId ? Number(academicYearId) : null, branchId ? Number(branchId) : null]
      ),
    ]);

    return {
      branches: branchSeats.rows.map((r) => ({
        ...r,
        remaining_seats: Math.max(0, Number(r.admission_capacity || 0) - Number(r.committed_count || 0)),
      })),
      sections: sectionSeats.rows.map((s) => ({
        ...s,
        remaining_seats: Math.max(0, Number(s.admission_capacity || 0) - Number(s.active_students || 0)),
      })),
    };
  },

  async upsertNumberSequence(payload, actor) {
    const res = await query(
      `INSERT INTO admission_number_sequences (institution_id, academic_year_id, prefix, separator, include_year, next_number, number_padding)
       VALUES (1, $1, $2, $3, $4, COALESCE($5, 1), $6)
       ON CONFLICT (institution_id, academic_year_id) DO UPDATE SET
         prefix = EXCLUDED.prefix,
         separator = EXCLUDED.separator,
         include_year = EXCLUDED.include_year,
         next_number = COALESCE($5, admission_number_sequences.next_number),
         number_padding = EXCLUDED.number_padding,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        payload.academicYearId,
        payload.prefix.toUpperCase(),
        payload.separator ?? '-',
        payload.includeYear !== false,
        payload.nextNumber || null,
        payload.numberPadding || 4,
      ]
    );
    await AuditRepository.record({
      userId: actor?.id,
      actorName: actor?.name || actor?.email,
      actorRole: actor?.role,
      action: 'ADMISSION_NUMBER_SEQUENCE_UPDATED',
      module: 'admissions',
      entityType: 'ADMISSION_SEQUENCE',
      entityId: String(payload.academicYearId),
      newValues: payload,
      reason: 'Updated admission number format',
    });
    return res.rows[0];
  },

  async updateSettings(payload, actor) {
    const existing = (await query('SELECT * FROM admission_settings WHERE institution_id = 1 LIMIT 1')).rows[0];
    const mergedTemplates = { ...(existing?.email_templates || {}), ...(payload.emailTemplates || {}) };

    const res = await query(
      `INSERT INTO admission_settings (
         institution_id, allow_public_applications, require_mandatory_docs_before_approve,
         require_fee_before_enrollment, allow_duplicate_phone_applications,
         auto_assign_roll_on_enroll, default_application_fee, email_templates, updated_by
       ) VALUES (1, COALESCE($1, TRUE), COALESCE($2, TRUE), COALESCE($3, FALSE), COALESCE($4, FALSE), COALESCE($5, TRUE), COALESCE($6, 500), $7, $8)
       ON CONFLICT (institution_id) DO UPDATE SET
         allow_public_applications = COALESCE($1, admission_settings.allow_public_applications),
         require_mandatory_docs_before_approve = COALESCE($2, admission_settings.require_mandatory_docs_before_approve),
         require_fee_before_enrollment = COALESCE($3, admission_settings.require_fee_before_enrollment),
         allow_duplicate_phone_applications = COALESCE($4, admission_settings.allow_duplicate_phone_applications),
         auto_assign_roll_on_enroll = COALESCE($5, admission_settings.auto_assign_roll_on_enroll),
         default_application_fee = COALESCE($6, admission_settings.default_application_fee),
         email_templates = $7,
         updated_by = $8,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        payload.allowPublicApplications ?? null,
        payload.requireMandatoryDocsBeforeApprove ?? null,
        payload.requireFeeBeforeEnrollment ?? null,
        payload.allowDuplicatePhoneApplications ?? null,
        payload.autoAssignRollOnEnroll ?? null,
        payload.defaultApplicationFee ?? null,
        JSON.stringify(mergedTemplates),
        actor?.id || null,
      ]
    );
    invalidateAdmissionCaches();
    return res.rows[0];
  },
};
