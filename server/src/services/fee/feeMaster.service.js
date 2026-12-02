import crypto from 'crypto';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';

export const toPaise = (v) => Math.round(Number(v || 0) * 100);
export const fromPaise = (p) => Number((Number(p || 0) / 100).toFixed(2));

const CACHE_PREFIX = 'fee:v2:';
export function invalidateFeeCaches() {
  cache.invalidatePrefix(CACHE_PREFIX);
}

export const FeeMasterService = {
  // ------------------ 1. Reference Metadata & Live Dashboard ------------------
  async getReferenceOptions() {
    const [ayRes, brRes, yrRes, secRes, headRes, structRes, schRes, accRes, setRes] = await Promise.all([
      query('SELECT id, name, code, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC'),
      query('SELECT id, code, name FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY display_order ASC, id ASC'),
      query('SELECT id, name FROM years ORDER BY id ASC'),
      query('SELECT id, code, name, branch_id, academic_year_id, year_id FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE ORDER BY branch_id, name ASC'),
      query('SELECT * FROM fee_heads ORDER BY display_order ASC, id ASC'),
      query(
        `SELECT fs.*, ay.name AS academic_year_name, b.code AS branch_code, b.name AS branch_name, y.name AS year_name,
                COALESCE(json_agg(json_build_object('fee_head_id', fsi.fee_head_id, 'amount', fsi.amount, 'is_optional', fsi.is_optional, 'name', fh.name, 'code', fh.code) ORDER BY fsi.id)
                  FILTER (WHERE fsi.id IS NOT NULL), '[]') AS items
         FROM fee_structures fs
         LEFT JOIN academic_years ay ON ay.id = fs.academic_year_id
         LEFT JOIN branches b ON b.id = fs.branch_id
         LEFT JOIN years y ON y.id = fs.year_id
         LEFT JOIN fee_structure_items fsi ON fsi.fee_structure_id = fs.id
         LEFT JOIN fee_heads fh ON fh.id = fsi.fee_head_id
         GROUP BY fs.id, ay.name, b.code, b.name, y.name
         ORDER BY fs.created_at DESC`
      ),
      query('SELECT * FROM scholarships WHERE is_active = TRUE ORDER BY name ASC'),
      query(
        `SELECT u.id, u.email, COALESCE(ap.employee_code, 'ACC') AS employee_code, ap.counter_name
         FROM users u
         JOIN roles r ON r.id = u.role_id AND LOWER(r.name) = 'accountant'
         LEFT JOIN accountant_profiles ap ON ap.user_id = u.id
         WHERE u.is_active = TRUE ORDER BY u.email ASC`
      ),
      query('SELECT * FROM fee_settings WHERE id = 1 LIMIT 1'),
    ]);

    return {
      academicYears: ayRes.rows,
      branches: brRes.rows,
      years: yrRes.rows,
      sections: secRes.rows,
      categories: headRes.rows,
      structures: structRes.rows,
      scholarships: schRes.rows,
      accountants: accRes.rows,
      settings: setRes.rows[0] || {},
    };
  },

  async getOverviewDashboard(filters = {}) {
    const ayId = filters.academicYearId ? Number(filters.academicYearId) : null;
    const bId = filters.branchId ? Number(filters.branchId) : null;
    const yId = filters.yearId ? Number(filters.yearId) : null;
    const sId = filters.sectionId ? Number(filters.sectionId) : null;
    const dateFrom = filters.dateFrom || null;
    const dateTo = filters.dateTo || null;

    const [
      accountKpi,
      paymentKpi,
      concessionKpi,
      refundKpi,
      pendingKpi,
      custodyKpi,
      monthlyChart,
      dailyChart,
      branchChart,
      ayChart,
      methodChart,
      concessionChart,
      accountantChart,
      recentTx,
    ] = await Promise.all([
      query(
        `SELECT
           COALESCE(SUM(sfa.total_fee), 0)::numeric(14,2) AS total_expected_fees,
           COALESCE(SUM(sfa.net_payable), 0)::numeric(14,2) AS net_payable_fees,
           COALESCE(SUM(sfa.total_paid), 0)::numeric(14,2) AS ledger_paid_fees,
           COALESCE(SUM(sfa.balance_due), 0)::numeric(14,2) AS total_outstanding,
           COALESCE(SUM(sfa.late_fee_applied), 0)::numeric(14,2) AS total_late_fees,
           COUNT(*) FILTER (WHERE sfa.balance_due <= 0 AND sfa.net_payable > 0)::int AS fully_paid_students,
           COUNT(*) FILTER (WHERE sfa.total_paid > 0 AND sfa.balance_due > 0)::int AS partially_paid_students,
           COUNT(*) FILTER (WHERE COALESCE(sfa.total_paid, 0) = 0 AND sfa.balance_due > 0)::int AS unpaid_students
         FROM student_fee_accounts sfa
         LEFT JOIN student_enrollments se ON se.student_id = sfa.student_id AND se.academic_year_id = sfa.academic_year_id
         WHERE ($1::int IS NULL OR sfa.academic_year_id = $1)
           AND ($2::int IS NULL OR se.branch_id = $2)
           AND ($3::int IS NULL OR se.year_id = $3)
           AND ($4::int IS NULL OR se.section_id = $4)`,
        [ayId, bId, yId, sId]
      ),
      query(
        `SELECT
           COALESCE(SUM(p.amount), 0)::numeric(14,2) AS total_collected,
           COALESCE(SUM(p.amount) FILTER (WHERE p.payment_method IN ('razorpay_online','online_razorpay') OR p.payment_mode = 'online_razorpay'), 0)::numeric(14,2) AS online_collected,
           COALESCE(SUM(p.amount) FILTER (WHERE p.payment_method = 'cash' OR p.payment_mode = 'cash'), 0)::numeric(14,2) AS cash_collected,
           COALESCE(SUM(p.amount) FILTER (WHERE p.payment_method NOT IN ('cash','razorpay_online','online_razorpay') AND COALESCE(p.payment_mode,'') NOT IN ('cash','online_razorpay')), 0)::numeric(14,2) AS other_verified_collected
         FROM payments p
         LEFT JOIN student_fee_accounts sfa ON sfa.id = p.student_fee_account_id
         LEFT JOIN student_enrollments se ON se.student_id = p.student_id AND se.academic_year_id = sfa.academic_year_id
         WHERE p.verification_status = 'verified' AND p.status IN ('success','completed')
           AND ($1::int IS NULL OR sfa.academic_year_id = $1)
           AND ($2::int IS NULL OR se.branch_id = $2)
           AND ($3::int IS NULL OR se.section_id = $3)
           AND ($4::date IS NULL OR DATE(p.transaction_date) >= $4::date)
           AND ($5::date IS NULL OR DATE(p.transaction_date) <= $5::date)`,
        [ayId, bId, sId, dateFrom, dateTo]
      ),
      query(
        `SELECT
           COALESCE(SUM(amount) FILTER (WHERE status = 'approved' AND concession_type NOT IN ('scholarship','merit_scholarship')), 0)::numeric(14,2) AS total_discounts,
           COALESCE(SUM(amount) FILTER (WHERE status = 'approved' AND concession_type IN ('scholarship','merit_scholarship')), 0)::numeric(14,2) AS total_scholarships
         FROM student_concessions`
      ),
      query(
        `SELECT
           COALESCE(SUM(rt.amount) FILTER (WHERE rt.status IN ('completed','processed')), 0)::numeric(14,2) AS total_refunds,
           COUNT(rr.id) FILTER (WHERE rr.status = 'pending')::int AS pending_refund_requests
         FROM refund_requests rr
         LEFT JOIN refund_transactions rt ON rt.refund_request_id = rr.id`
      ),
      query(
        `SELECT
           (SELECT COALESCE(SUM(amount), 0)::numeric(14,2) FROM payment_orders WHERE status IN ('created','attempted')) AS pending_online_amount,
           (SELECT COUNT(*)::int FROM offline_payment_submissions WHERE status = 'pending_verification') AS pending_verification_count,
           (SELECT COALESCE(SUM(amount), 0)::numeric(14,2) FROM offline_payment_submissions WHERE status = 'pending_verification') AS pending_verification_amount`
      ),
      query(
        `SELECT
           (SELECT COALESCE(SUM(opening_balance + cash_collected - cash_refunded - cash_handed_over - cash_deposited), 0)::numeric(14,2) FROM cash_registers WHERE status = 'open') AS cash_held_by_accountant,
           (SELECT COALESCE(SUM(amount), 0)::numeric(14,2) FROM cash_deposit_records WHERE verification_status = 'verified') AS cash_deposited_verified,
           (SELECT COALESCE(SUM(amount), 0)::numeric(14,2) FROM cash_deposit_records WHERE verification_status = 'pending_verification') AS pending_deposits_amount,
           (SELECT COALESCE(SUM(amount), 0)::numeric(14,2) FROM cash_movements WHERE movement_type = 'HANDOVER' AND confirmation_status = 'confirmed') AS cash_handed_over_confirmed,
           (SELECT COUNT(*)::int FROM cash_registers WHERE discrepancy_flagged = TRUE AND chairman_reviewed_at IS NULL) AS unreviewed_discrepancies`
      ),
      query(
        `SELECT TO_CHAR(DATE_TRUNC('month', transaction_date), 'Mon YYYY') AS label,
                COALESCE(SUM(amount), 0)::numeric(14,2) AS amount
         FROM payments WHERE verification_status = 'verified' AND status IN ('success','completed')
           AND transaction_date >= CURRENT_DATE - INTERVAL '12 months'
         GROUP BY DATE_TRUNC('month', transaction_date) ORDER BY DATE_TRUNC('month', transaction_date) ASC`
      ),
      query(
        `SELECT TO_CHAR(DATE(transaction_date), 'YYYY-MM-DD') AS day,
                COALESCE(SUM(amount), 0)::numeric(14,2) AS amount
         FROM payments WHERE verification_status = 'verified' AND status IN ('success','completed')
           AND transaction_date >= CURRENT_DATE - INTERVAL '30 days'
         GROUP BY DATE(transaction_date) ORDER BY DATE(transaction_date) ASC`
      ),
      query(
        `SELECT b.code AS branch_code, b.name AS branch_name,
                COALESCE(SUM(sfa.net_payable), 0)::numeric(14,2) AS expected,
                COALESCE(SUM(sfa.total_paid), 0)::numeric(14,2) AS collected,
                COALESCE(SUM(sfa.balance_due), 0)::numeric(14,2) AS outstanding
         FROM branches b
         LEFT JOIN student_enrollments se ON se.branch_id = b.id AND ($1::int IS NULL OR se.academic_year_id = $1)
         LEFT JOIN student_fee_accounts sfa ON sfa.student_id = se.student_id AND ($1::int IS NULL OR sfa.academic_year_id = $1)
         WHERE b.is_deleted = FALSE
         GROUP BY b.id, b.code, b.name ORDER BY b.display_order ASC`,
        [ayId]
      ),
      query(
        `SELECT ay.name AS academic_year_name,
                COALESCE(SUM(sfa.net_payable), 0)::numeric(14,2) AS expected,
                COALESCE(SUM(sfa.total_paid), 0)::numeric(14,2) AS collected
         FROM academic_years ay
         LEFT JOIN student_fee_accounts sfa ON sfa.academic_year_id = ay.id
         GROUP BY ay.id, ay.name, ay.start_date ORDER BY ay.start_date DESC`
      ),
      query(
        `SELECT COALESCE(payment_method, payment_mode, 'other') AS method,
                COUNT(*)::int AS count,
                COALESCE(SUM(amount), 0)::numeric(14,2) AS amount
         FROM payments WHERE verification_status = 'verified' AND status IN ('success','completed')
         GROUP BY 1 ORDER BY amount DESC`
      ),
      query(
        `SELECT concession_type, COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::numeric(14,2) AS amount
         FROM student_concessions WHERE status = 'approved'
         GROUP BY 1 ORDER BY amount DESC`
      ),
      query(
        `SELECT COALESCE(u.email, 'Online / Self-Service') AS accountant_email,
                COUNT(cc.id)::int AS collection_count,
                COALESCE(SUM(cc.amount_received), 0)::numeric(14,2) AS total_cash
         FROM cash_collections cc
         LEFT JOIN users u ON u.id = cc.received_by
         GROUP BY u.email ORDER BY total_cash DESC`
      ),
      query(
        `SELECT p.id, p.payment_number, p.receipt_number, p.amount, p.payment_method, p.verification_status, p.transaction_date,
                sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name
         FROM payments p JOIN student_profiles sp ON sp.id = p.student_id
         ORDER BY p.transaction_date DESC LIMIT 20`
      ),
    ]);

    return {
      cards: {
        ...accountKpi.rows[0],
        ...paymentKpi.rows[0],
        ...concessionKpi.rows[0],
        ...refundKpi.rows[0],
        ...pendingKpi.rows[0],
        ...custodyKpi.rows[0],
      },
      charts: {
        monthlyCollection: monthlyChart.rows,
        dailyCollection: dailyChart.rows,
        branchComparison: branchChart.rows,
        academicYearComparison: ayChart.rows,
        methodBreakdown: methodChart.rows,
        concessionDistribution: concessionChart.rows,
        accountantSummary: accountantChart.rows,
      },
      recentTransactions: recentTx.rows,
    };
  },

  // ------------------ 2. Fee Categories (Dynamic) ------------------
  async listCategories() {
    return (await query('SELECT * FROM fee_heads ORDER BY display_order ASC, id ASC')).rows;
  },

  async upsertCategory(id, payload, actor) {
    const cleanCode = payload.code.trim().toUpperCase().replace(/\s+/g, '_');
    const dup = await query('SELECT id FROM fee_heads WHERE UPPER(code) = $1 AND ($2::int IS NULL OR id <> $2)', [cleanCode, id || null]);
    if (dup.rows.length) throw ApiError.conflict(`Fee category code "${cleanCode}" already exists`, 'DUPLICATE_FEE_CATEGORY');

    const row = id
      ? (
          await query(
            `UPDATE fee_heads SET name = $2, code = $3, description = $4, default_amount = $5, is_mandatory = $6,
                                  is_refundable = $7, installments_allowed = $8, payment_frequency = $9,
                                  applicable_branch_ids = $10, applicable_year_ids = $11, is_active = $12, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 RETURNING *`,
            [
              id, payload.name, cleanCode, payload.description || null, payload.defaultAmount, payload.isMandatory,
              payload.isRefundable, payload.installmentsAllowed, payload.paymentFrequency,
              payload.applicableBranchIds, payload.applicableYearIds, payload.isActive,
            ]
          )
        ).rows[0]
      : (
          await query(
            `INSERT INTO fee_heads (name, code, description, default_amount, is_mandatory, is_refundable, installments_allowed, payment_frequency, applicable_branch_ids, applicable_year_ids, is_active)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
            [
              payload.name, cleanCode, payload.description || null, payload.defaultAmount, payload.isMandatory,
              payload.isRefundable, payload.installmentsAllowed, payload.paymentFrequency,
              payload.applicableBranchIds, payload.applicableYearIds, payload.isActive,
            ]
          )
        ).rows[0];

    await query(
      `INSERT INTO fee_audit_logs (entity_type, entity_id, action, changed_by, new_values)
       VALUES ('fee_category', $1, $2, $3, $4)`,
      [String(row.id), id ? 'UPDATED' : 'CREATED', actor?.id || null, JSON.stringify(row)]
    );
    invalidateFeeCaches();
    return row;
  },

  // ------------------ 3. Standard Fee Structures + Copy to New Year ------------------
  async listStructures({ academicYearId = null, branchId = null, yearId = null } = {}) {
    return (
      await query(
        `SELECT fs.*, ay.name AS academic_year_name, b.code AS branch_code, b.name AS branch_name, y.name AS year_name,
                COALESCE(json_agg(json_build_object('fee_head_id', fsi.fee_head_id, 'amount', fsi.amount, 'is_optional', fsi.is_optional, 'name', fh.name, 'code', fh.code) ORDER BY fsi.id)
                  FILTER (WHERE fsi.id IS NOT NULL), '[]') AS items
         FROM fee_structures fs
         LEFT JOIN academic_years ay ON ay.id = fs.academic_year_id
         LEFT JOIN branches b ON b.id = fs.branch_id
         LEFT JOIN years y ON y.id = fs.year_id
         LEFT JOIN fee_structure_items fsi ON fsi.fee_structure_id = fs.id
         LEFT JOIN fee_heads fh ON fh.id = fsi.fee_head_id
         WHERE ($1::int IS NULL OR fs.academic_year_id = $1)
           AND ($2::int IS NULL OR fs.branch_id = $2)
           AND ($3::int IS NULL OR fs.year_id = $3)
         GROUP BY fs.id, ay.name, b.code, b.name, y.name
         ORDER BY fs.created_at DESC`,
        [academicYearId ? Number(academicYearId) : null, branchId ? Number(branchId) : null, yearId ? Number(yearId) : null]
      )
    ).rows;
  },

  async createOrUpdateStructure(structureId, payload, actor) {
    const totalPaise = payload.items.reduce((acc, it) => acc + toPaise(it.amount), 0);
    if (totalPaise <= 0) throw ApiError.badRequest('Fee structure total must be greater than zero');
    const totalAmt = fromPaise(totalPaise);

    return withTransaction(async (client) => {
      const code = payload.code || `FS-${payload.branchId}-${payload.yearId}-${Date.now().toString().slice(-4)}`;
      let fsRow;
      if (structureId) {
        fsRow = (
          await client.query(
            `UPDATE fee_structures
             SET name = $2, description = $3, total_amount = $4, installments_allowed = $5,
                 installment_plan_type = $6, section_id = $7, effective_date = COALESCE($8::date, effective_date),
                 status = $9::varchar, is_active = ($9::varchar = 'active'), updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 RETURNING *`,
            [structureId, payload.name, payload.description || null, totalAmt, payload.installmentsAllowed, payload.installmentPlanType, payload.sectionId || null, payload.effectiveDate || null, payload.status]
          )
        ).rows[0];
        if (!fsRow) throw ApiError.notFound('Fee structure not found');
        await client.query('DELETE FROM fee_structure_items WHERE fee_structure_id = $1', [structureId]);
      } else {
        fsRow = (
          await client.query(
            `INSERT INTO fee_structures (
               academic_year_id, branch_id, year_id, section_id, name, code, total_amount,
               description, installments_allowed, installment_plan_type, effective_date, status, is_active
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,COALESCE($11::date, CURRENT_DATE),$12::varchar,($12::varchar = 'active')) RETURNING *`,
            [
              payload.academicYearId, payload.branchId, payload.yearId, payload.sectionId || null,
              payload.name, code, totalAmt, payload.description || null,
              payload.installmentsAllowed, payload.installmentPlanType, payload.effectiveDate || null, payload.status,
            ]
          )
        ).rows[0];
      }

      for (const it of payload.items) {
        await client.query(
          `INSERT INTO fee_structure_items (fee_structure_id, fee_head_id, amount, is_optional)
           VALUES ($1,$2,$3,$4)`,
          [fsRow.id, it.feeHeadId, fromPaise(toPaise(it.amount)), Boolean(it.isOptional)]
        );
      }

      // IMPORTANT RULE: Editing standard structure NEVER rewrites existing student agreements!
      await client.query(
        `INSERT INTO fee_audit_logs (entity_type, entity_id, action, changed_by, new_values)
         VALUES ('fee_structure', $1, $2, $3, $4)`,
        [String(fsRow.id), structureId ? 'STRUCTURE_UPDATED_PRESERVING_AGREEMENTS' : 'STRUCTURE_CREATED', actor?.id || null, JSON.stringify(fsRow)]
      );
      invalidateFeeCaches();
      return fsRow;
    });
  },

  async copyStructureToYear(sourceId, { targetAcademicYearId, activateImmediately = false, reviewed = false }, actor) {
    if (activateImmediately && !reviewed) {
      throw ApiError.badRequest('Fee structure copy must be explicitly reviewed before immediate activation');
    }
    const src = (await query('SELECT * FROM fee_structures WHERE id = $1', [sourceId])).rows[0];
    if (!src) throw ApiError.notFound('Source fee structure not found');
    const items = (await query('SELECT * FROM fee_structure_items WHERE fee_structure_id = $1', [sourceId])).rows;
    const ay = (await query('SELECT name FROM academic_years WHERE id = $1', [targetAcademicYearId])).rows[0];
    if (!ay) throw ApiError.notFound('Target academic year not found');

    return withTransaction(async (client) => {
      const nextStatus = activateImmediately ? 'active' : 'draft';
      const ins = (
        await client.query(
          `INSERT INTO fee_structures (
             academic_year_id, branch_id, year_id, section_id, name, code, total_amount,
             description, installments_allowed, installment_plan_type, copied_from_structure_id, status, is_active
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::varchar,($12::varchar = 'active')) RETURNING *`,
          [
            targetAcademicYearId, src.branch_id, src.year_id, src.section_id,
            `${src.name} (${ay.name})`, `COPY-${src.id}-AY${targetAcademicYearId}-${Date.now().toString().slice(-3)}`,
            src.total_amount, src.description, src.installments_allowed, src.installment_plan_type,
            src.id, nextStatus,
          ]
        )
      ).rows[0];

      for (const it of items) {
        await client.query('INSERT INTO fee_structure_items (fee_structure_id, fee_head_id, amount, is_optional) VALUES ($1,$2,$3,$4)', [ins.id, it.fee_head_id, it.amount, it.is_optional]);
      }
      return ins;
    });
  },

  // ------------------ 4. Student-Wise Fee Agreements, Approval & Versioning ------------------
  async listAgreements({ academicYearId = null, branchId = null, status = null, studentId = null } = {}) {
    return (
      await query(
        `SELECT fa.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                b.code AS branch_code, b.name AS branch_name, s.code AS section_code, ay.name AS academic_year_name,
                fs.name AS standard_structure_name,
                COALESCE(sfa.total_paid, 0)::numeric(14,2) AS total_paid,
                COALESCE(sfa.balance_due, fa.final_agreed_amount)::numeric(14,2) AS remaining_balance
         FROM fee_agreements fa
         JOIN student_profiles sp ON sp.id = fa.student_id
         LEFT JOIN academic_years ay ON ay.id = fa.academic_year_id
         LEFT JOIN branches b ON b.id = fa.branch_id
         LEFT JOIN sections s ON s.id = fa.section_id
         LEFT JOIN fee_structures fs ON fs.id = fa.standard_fee_structure_id
         LEFT JOIN student_fee_accounts sfa ON sfa.student_id = fa.student_id AND sfa.academic_year_id = fa.academic_year_id
         WHERE ($1::int IS NULL OR fa.academic_year_id = $1)
           AND ($2::int IS NULL OR fa.branch_id = $2)
           AND ($3::text IS NULL OR fa.workflow_status = $3)
           AND ($4::uuid IS NULL OR fa.student_id = $4)
         ORDER BY fa.created_at DESC LIMIT 200`,
        [academicYearId ? Number(academicYearId) : null, branchId ? Number(branchId) : null, status || null, studentId || null]
      )
    ).rows;
  },

  async getAgreementDetail(agreementId) {
    const ag = (
      await query(
        `SELECT fa.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                sp.primary_phone, b.code AS branch_code, b.name AS branch_name, ay.name AS academic_year_name,
                s.code AS section_code, y.name AS year_name, fs.name AS standard_structure_name
         FROM fee_agreements fa
         JOIN student_profiles sp ON sp.id = fa.student_id
         LEFT JOIN academic_years ay ON ay.id = fa.academic_year_id
         LEFT JOIN branches b ON b.id = fa.branch_id
         LEFT JOIN sections s ON s.id = fa.section_id
         LEFT JOIN years y ON y.id = fa.year_id
         LEFT JOIN fee_structures fs ON fs.id = fa.standard_fee_structure_id
         WHERE fa.id = $1`,
        [agreementId]
      )
    ).rows[0];
    if (!ag) throw ApiError.notFound('Fee agreement not found');

    const [items, versions, accountRes] = await Promise.all([
      query('SELECT * FROM fee_agreement_items WHERE fee_agreement_id = $1 ORDER BY created_at ASC', [agreementId]),
      query('SELECT fav.*, u.email AS changed_by_email FROM fee_agreement_versions fav LEFT JOIN users u ON u.id = fav.changed_by WHERE fav.fee_agreement_id = $1 ORDER BY fav.version_number DESC', [agreementId]),
      query('SELECT * FROM student_fee_accounts WHERE student_id = $1 AND academic_year_id = $2 LIMIT 1', [ag.student_id, ag.academic_year_id]),
    ]);
    const account = accountRes.rows[0] || null;
    const installments = account ? (await query('SELECT * FROM fee_installments WHERE student_fee_account_id = $1 ORDER BY installment_number ASC', [account.id])).rows : [];
    return { agreement: ag, items: items.rows, versions: versions.rows, account, installments };
  },

  async createStudentAgreement(payload, actor) {
    return withTransaction(async (client) => {
      const stu = (
        await client.query(
          `SELECT sp.*, se.id AS enrollment_id, se.academic_year_id, se.branch_id, se.year_id, se.section_id
           FROM student_profiles sp
           LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
           WHERE sp.id = $1 AND sp.is_deleted = FALSE
           ORDER BY se.created_at DESC LIMIT 1`,
          [payload.studentId]
        )
      ).rows[0];
      if (!stu) throw ApiError.notFound('Student profile not found');

      const ayId = payload.academicYearId || stu.academic_year_id || (await client.query('SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1')).rows[0]?.id;
      const settings = (await client.query('SELECT * FROM fee_settings WHERE id = 1 LIMIT 1')).rows[0] || { concession_chairman_approval_threshold: 5000, allow_principal_direct_agreement_approval: true };

      let standardAmt = 0;
      if (payload.feeStructureId) {
        const fsRow = (await client.query('SELECT total_amount FROM fee_structures WHERE id = $1', [payload.feeStructureId])).rows[0];
        if (!fsRow) throw ApiError.notFound('Standard fee structure not found');
        standardAmt = Number(fsRow.total_amount);
      } else {
        standardAmt = Number(payload.finalAgreedAmount) + Number(payload.concessionAmount || 0) + Number(payload.scholarshipAmount || 0);
      }

      // Check installment totals match payable amount when installments provided
      if (payload.installments?.length) {
        const instPaise = payload.installments.reduce((acc, i) => acc + toPaise(i.amount), 0);
        const payablePaise = toPaise(payload.finalAgreedAmount);
        if (Math.abs(instPaise - payablePaise) > 100) {
          throw ApiError.badRequest(
            `Installment total (₹${fromPaise(instPaise)}) must match final agreed payable amount (₹${fromPaise(payablePaise)})`,
            'INSTALLMENT_TOTAL_MISMATCH'
          );
        }
      }

      const totalConcessionPaise = toPaise(payload.concessionAmount) + toPaise(payload.scholarshipAmount);
      const role = String(actor?.role || '').toLowerCase();
      const requiresChairmanApproval =
        payload.submitForApproval ||
        (fromPaise(totalConcessionPaise) > Number(settings.concession_chairman_approval_threshold) && !['chairman', 'super_admin'].includes(role));

      const wfStatus = requiresChairmanApproval ? 'pending_approval' : 'approved';
      const agNo = `FAG-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const parentInfo = (
        await client.query(
          `SELECT u.email, pp.father_phone FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           LEFT JOIN users u ON u.id = pp.user_id
           WHERE psl.student_id = $1 LIMIT 1`,
          [payload.studentId]
        )
      ).rows[0];

      // Mark older active agreements for same student+AY as superseded
      await client.query(
        `UPDATE fee_agreements SET workflow_status = 'superseded', status = 'superseded', updated_at = CURRENT_TIMESTAMP
         WHERE student_id = $1 AND academic_year_id = $2 AND status = 'active'`,
        [payload.studentId, ayId]
      );

      const ag = (
        await client.query(
          `INSERT INTO fee_agreements (
             agreement_number, student_id, enrollment_id, academic_year_id, branch_id, year_id, section_id,
             standard_fee_structure_id, admission_application_id,
             original_fee_amount, negotiated_admission_fee, negotiated_tuition_fee, other_agreed_charges,
             concession_amount, scholarship_amount, additional_charges, final_agreed_amount,
             initial_payment_amount, concession_reason, installments, special_terms,
             discussion_date, agreement_valid_until, allowed_payment_methods,
             parent_email, parent_phone, parent_confirmed, parent_confirmed_at, supporting_doc_url,
             workflow_status, status, approved_by, approved_at, created_by, version
           ) VALUES (
             $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,
             COALESCE($22::date, CURRENT_DATE), $23::date, $24, $25, $26, $27::boolean, CASE WHEN $27::boolean THEN CURRENT_TIMESTAMP ELSE NULL END, $28,
             $29::varchar, 'active', CASE WHEN $29::varchar = 'approved' THEN $30::uuid ELSE NULL END, CASE WHEN $29::varchar = 'approved' THEN CURRENT_TIMESTAMP ELSE NULL END, $30::uuid, 1
           ) RETURNING *`,
          [
            agNo, payload.studentId, stu.enrollment_id || null, ayId, stu.branch_id || null, stu.year_id || null, stu.section_id || null,
            payload.feeStructureId || null, payload.admissionApplicationId || null,
            standardAmt, payload.negotiatedAdmissionFee, payload.negotiatedTuitionFee, payload.otherAgreedCharges,
            payload.concessionAmount, payload.scholarshipAmount, payload.additionalCharges, payload.finalAgreedAmount,
            payload.initialPaymentAmount, payload.concessionReason || null, JSON.stringify(payload.installments || []),
            payload.specialTerms || null, payload.discussionDate || null, payload.agreementValidUntil || null,
            JSON.stringify(payload.allowedPaymentMethods || ['online', 'cash']),
            parentInfo?.email || null, parentInfo?.father_phone || stu.primary_phone || null,
            Boolean(payload.parentConfirmed), payload.supportingDocUrl || null,
            wfStatus, actor?.id || null,
          ]
        )
      ).rows[0];

      // Save breakdown items
      for (const it of payload.items || []) {
        await client.query(
          `INSERT INTO fee_agreement_items (fee_agreement_id, fee_head_id, category_name, standard_amount, agreed_amount, concession_amount, net_amount, notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [ag.id, it.feeHeadId || null, it.categoryName, it.standardAmount, it.agreedAmount, it.concessionAmount || 0, Math.max(0, Number(it.agreedAmount) - Number(it.concessionAmount || 0)), it.notes || null]
        );
      }

      // Sync canonical student_fee_accounts cleanly WITHOUT erasing existing verified payments!
      const acc = await this.syncAccountAndInstallmentsTx(client, ag, payload.installments, actor);

      // Update admission_application if linked
      if (payload.admissionApplicationId) {
        await client.query('UPDATE admission_applications SET updated_at = CURRENT_TIMESTAMP WHERE id = $1', [payload.admissionApplicationId]);
      }

      await client.query(
        `INSERT INTO fee_audit_logs (entity_type, entity_id, action, changed_by, new_values)
         VALUES ('fee_agreement', $1, 'AGREEMENT_CREATED', $2, $3)`,
        [ag.id, actor?.id || null, JSON.stringify({ agNo, finalAgreedAmount: payload.finalAgreedAmount, wfStatus })]
      );

      invalidateFeeCaches();
      return { agreement: ag, account: acc, requiresChairmanApproval };
    });
  },

  async syncAccountAndInstallmentsTx(client, ag, installments = null, actor = null) {
    const existAcc = (await client.query('SELECT * FROM student_fee_accounts WHERE student_id = $1 AND academic_year_id = $2 FOR UPDATE', [ag.student_id, ag.academic_year_id])).rows[0];
    const concessionTot = fromPaise(toPaise(ag.concession_amount) + toPaise(ag.scholarship_amount));
    const netPayable = Number(ag.final_agreed_amount);
    const totalPaid = existAcc ? Number(existAcc.total_paid || 0) : 0;
    const balanceDue = Math.max(0, fromPaise(toPaise(netPayable) - toPaise(totalPaid)));
    const payStatus = balanceDue <= 0 ? 'paid' : totalPaid > 0 ? 'partially_paid' : 'unpaid';

    let acc;
    if (existAcc) {
      acc = (
        await client.query(
          `UPDATE student_fee_accounts
           SET fee_structure_id = COALESCE($2, fee_structure_id),
               fee_agreement_id = $3,
               admission_application_id = COALESCE($4, admission_application_id),
               total_fee = $5,
               scholarship_discount = $6,
               concession_amount = $7,
               net_payable = $8,
               balance_due = $9,
               status = $10,
               payment_status = $10,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [existAcc.id, ag.standard_fee_structure_id, ag.id, ag.admission_application_id, ag.original_fee_amount, ag.scholarship_amount || 0, concessionTot, netPayable, balanceDue, payStatus]
        )
      ).rows[0];
    } else {
      acc = (
        await client.query(
          `INSERT INTO student_fee_accounts (
             student_id, academic_year_id, fee_structure_id, fee_agreement_id, admission_application_id,
             total_fee, scholarship_discount, concession_amount, net_payable, total_paid, balance_due, status, payment_status
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0,$9,'unpaid','unpaid') RETURNING *`,
          [ag.student_id, ag.academic_year_id, ag.standard_fee_structure_id, ag.id, ag.admission_application_id, ag.original_fee_amount, ag.scholarship_amount || 0, concessionTot, netPayable]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description, created_by)
         VALUES ($1,$2,'fee_assigned',$3,'fee_agreement',$4,0,$4,$5,$6)`,
        [acc.id, ag.student_id, ag.id, netPayable, `Fee agreement ${ag.agreement_number} assigned (Payable ₹${netPayable})`, actor?.id || null]
      );
    }

    if (installments && installments.length) {
      // Only replace unpaid installments if zero payments exist yet; preserve partially/fully paid installments!
      const paidInsts = (await client.query('SELECT COUNT(*)::int AS cnt FROM fee_installments WHERE student_fee_account_id = $1 AND paid_amount > 0', [acc.id])).rows[0].cnt;
      if (paidInsts === 0) {
        await client.query('DELETE FROM fee_installments WHERE student_fee_account_id = $1', [acc.id]);
        for (let i = 0; i < installments.length; i++) {
          const it = installments[i];
          await client.query(
            `INSERT INTO fee_installments (
               student_fee_account_id, fee_agreement_id, installment_number, installment_name,
               amount, due_date, paid_amount, balance_amount, is_initial_payment, status
             ) VALUES ($1,$2,$3,$4,$5,$6::date,0,$5,$7,'pending')`,
            [acc.id, ag.id, i + 1, it.name, it.amount, it.dueDate, Boolean(it.isInitialPayment)]
          );
        }
      }
    }
    return acc;
  },

  async updateAgreementWithVersion(agreementId, payload, actor) {
    return withTransaction(async (client) => {
      const ag = (await client.query('SELECT * FROM fee_agreements WHERE id = $1 FOR UPDATE', [agreementId])).rows[0];
      if (!ag) throw ApiError.notFound('Fee agreement not found');
      if (['cancelled', 'superseded'].includes(ag.workflow_status)) {
        throw ApiError.conflict(`Cannot modify agreement in "${ag.workflow_status}" status`);
      }

      const accRes = (await client.query('SELECT * FROM student_fee_accounts WHERE student_id = $1 AND academic_year_id = $2', [ag.student_id, ag.academic_year_id])).rows[0];
      const alreadyPaid = Number(accRes?.total_paid || 0);
      if (Number(payload.finalAgreedAmount) < alreadyPaid) {
        throw ApiError.badRequest(`New agreed amount (₹${payload.finalAgreedAmount}) cannot be less than already verified payments received (₹${alreadyPaid})`, 'BELOW_PAID_AMOUNT');
      }

      // Preserve snapshot in fee_agreement_versions
      await client.query(
        `INSERT INTO fee_agreement_versions (
           fee_agreement_id, student_id, version_number, previous_amount, new_amount,
           concession_amount, change_reason, installments, changed_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          ag.id, ag.student_id, Number(ag.version || 1), ag.final_agreed_amount,
          payload.finalAgreedAmount, payload.concessionAmount, payload.changeReason,
          JSON.stringify(payload.installments || ag.installments || []), actor?.id || null,
        ]
      );

      const delta = fromPaise(toPaise(payload.finalAgreedAmount) - toPaise(ag.final_agreed_amount));
      const updatedAg = (
        await client.query(
          `UPDATE fee_agreements
           SET final_agreed_amount = $2, concession_amount = $3, scholarship_amount = $4,
               additional_charges = $5, special_terms = COALESCE($6, special_terms),
               installments = COALESCE($7, installments),
               version = COALESCE(version, 1) + 1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [ag.id, payload.finalAgreedAmount, payload.concessionAmount, payload.scholarshipAmount, payload.additionalCharges, payload.specialTerms || null, payload.installments ? JSON.stringify(payload.installments) : null]
        )
      ).rows[0];

      const acc = await this.syncAccountAndInstallmentsTx(client, updatedAg, payload.installments || null, actor);

      if (delta !== 0 && acc) {
        await client.query(
          `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description, created_by)
           VALUES ($1,$2,'adjustment',$3,'fee_agreement_version',$4,$5,$6,$7,$8)`,
          [
            acc.id, ag.student_id, updatedAg.id,
            delta > 0 ? delta : 0, delta < 0 ? Math.abs(delta) : 0, acc.balance_due,
            `Agreement v${updatedAg.version} adjustment (${payload.changeReason})`, actor?.id || null,
          ]
        );
      }

      invalidateFeeCaches();
      return { agreement: updatedAg, account: acc };
    });
  },

  async transitionWorkflow(agreementId, { action, notes = '' }, actor) {
    const role = String(actor?.role || '').toLowerCase();
    return withTransaction(async (client) => {
      const ag = (await client.query('SELECT * FROM fee_agreements WHERE id = $1 FOR UPDATE', [agreementId])).rows[0];
      if (!ag) throw ApiError.notFound('Fee agreement not found');

      let nextStatus = ag.workflow_status;
      if (action === 'SUBMIT') nextStatus = 'pending_approval';
      else if (action === 'APPROVE') {
        if (!['chairman', 'super_admin', 'principal'].includes(role)) throw ApiError.forbidden('Unauthorized to approve fee agreements');
        nextStatus = 'approved';
      } else if (action === 'REJECT') nextStatus = 'draft';
      else if (action === 'SHARE_WITH_PARENT') nextStatus = 'shared_with_parent';
      else if (action === 'PARENT_ACCEPT') nextStatus = 'accepted';
      else if (action === 'CANCEL') {
        const paid = (await client.query('SELECT total_paid FROM student_fee_accounts WHERE fee_agreement_id = $1', [ag.id])).rows[0]?.total_paid || 0;
        if (Number(paid) > 0) throw ApiError.conflict('Cannot cancel an agreement with verified payments; issue a refund instead');
        nextStatus = 'cancelled';
      }

      const upd = (
        await client.query(
          `UPDATE fee_agreements
           SET workflow_status = $2::varchar,
               status = CASE WHEN $2::varchar = 'cancelled' THEN 'cancelled' ELSE status END,
               approved_by = CASE WHEN $2::varchar = 'approved' THEN $3::uuid ELSE approved_by END,
               approved_at = CASE WHEN $2::varchar = 'approved' THEN CURRENT_TIMESTAMP ELSE approved_at END,
               shared_with_parent_at = CASE WHEN $2::varchar = 'shared_with_parent' THEN CURRENT_TIMESTAMP ELSE shared_with_parent_at END,
               parent_confirmed = CASE WHEN $2::varchar = 'accepted' THEN TRUE ELSE parent_confirmed END,
               parent_confirmed_at = CASE WHEN $2::varchar = 'accepted' THEN CURRENT_TIMESTAMP ELSE parent_confirmed_at END,
               parent_confirmation_notes = CASE WHEN $2::varchar = 'accepted' THEN COALESCE($4, parent_confirmation_notes) ELSE parent_confirmation_notes END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [ag.id, nextStatus, actor?.id || null, notes || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO fee_audit_logs (entity_type, entity_id, action, changed_by, previous_values, new_values)
         VALUES ('fee_agreement', $1, $2, $3, $4, $5)`,
        [ag.id, `WORKFLOW_${action}`, actor?.id || null, JSON.stringify({ workflow_status: ag.workflow_status }), JSON.stringify({ workflow_status: nextStatus, notes })]
      );
      invalidateFeeCaches();
      return upd;
    });
  },

  async configureInstallments({ studentId, academicYearId = null, installments }, actor) {
    return withTransaction(async (client) => {
      const acc = (
        await client.query(
          `SELECT * FROM student_fee_accounts
           WHERE student_id = $1 AND ($2::int IS NULL OR academic_year_id = $2)
           ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
          [studentId, academicYearId]
        )
      ).rows[0];
      if (!acc) throw ApiError.notFound('Student fee account not found');

      const totalPaid = Number(acc.total_paid || 0);
      const totalInst = fromPaise(installments.reduce((a, i) => a + toPaise(i.amount), 0));
      const balanceRequired = Number(acc.net_payable);
      if (Math.abs(totalInst - balanceRequired) > 1 && Math.abs(totalInst - Number(acc.balance_due)) > 1) {
        throw ApiError.badRequest(
          `Installment schedule total (₹${totalInst}) must equal student net payable (₹${balanceRequired}) or remaining balance (₹${acc.balance_due})`,
          'INSTALLMENT_TOTAL_MISMATCH'
        );
      }

      // Only replace unpaid pending installments so paid installments stay intact!
      await client.query('DELETE FROM fee_installments WHERE student_fee_account_id = $1 AND paid_amount = 0', [acc.id]);
      const startNum = (await client.query('SELECT COALESCE(MAX(installment_number), 0)::int AS m FROM fee_installments WHERE student_fee_account_id = $1', [acc.id])).rows[0].m;

      const created = [];
      for (let i = 0; i < installments.length; i++) {
        const it = installments[i];
        const row = (
          await client.query(
            `INSERT INTO fee_installments (
               student_fee_account_id, fee_agreement_id, installment_number, installment_name,
               amount, due_date, paid_amount, balance_amount, is_initial_payment, status
             ) VALUES ($1,$2,$3,$4,$5,$6::date,0,$5,$7,'pending') RETURNING *`,
            [acc.id, acc.fee_agreement_id || null, startNum + i + 1, it.name, it.amount, it.dueDate, Boolean(it.isInitialPayment)]
          )
        ).rows[0];
        created.push(row);
      }

      await client.query(
        `INSERT INTO fee_audit_logs (entity_type, entity_id, action, changed_by, new_values)
         VALUES ('fee_installments', $1, 'CONFIGURED', $2, $3)`,
        [acc.id, actor?.id || null, JSON.stringify({ totalPaid, count: created.length })]
      );
      return created;
    });
  },
};
