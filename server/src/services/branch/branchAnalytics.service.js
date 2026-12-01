import { query } from '../../database/index.js';
import { cache } from '../../utils/cache.js';
import { resolveAcademicYearId, ensureBranchExists } from './branchHelpers.js';

export const BranchAnalyticsService = {
  async getStudentSummary({ branchId = null, academicYearId = null, sectionId = null, search = '', page = 1, limit = 25 } = {}) {
    if (branchId) await ensureBranchExists(null, branchId);
    const year = await resolveAcademicYearId(null, academicYearId);
    const yearId = year?.id || null;
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
    const offset = (safePage - 1) * safeLimit;

    const params = [yearId];
    const filters = ["COALESCE(LOWER(se.status), 'active') NOT IN ('withdrawn', 'cancelled', 'deleted', 'transferred')"];

    if (branchId) {
      params.push(Number(branchId));
      filters.push(`se.branch_id = $${params.length}`);
    }
    if (sectionId) {
      params.push(Number(sectionId));
      filters.push(`se.section_id = $${params.length}`);
    }
    if (search) {
      params.push(`%${search.trim()}%`);
      filters.push(
        `(sp.first_name ILIKE $${params.length} OR sp.last_name ILIKE $${params.length} OR COALESCE(sp.admission_number,'') ILIKE $${params.length} OR COALESCE(se.roll_number, sp.roll_number, '') ILIKE $${params.length})`
      );
    }

    const whereSql = `WHERE b.is_deleted = FALSE AND ($1::int IS NULL OR se.academic_year_id = $1) AND ${filters.join(' AND ')}`;

    const [summaryRes, byBranchRes, countRes, studentsRes] = await Promise.all([
      query(
        `SELECT
           COUNT(*)::int AS total_students,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(sp.gender,'')) = 'male')::int AS male_count,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(sp.gender,'')) = 'female')::int AS female_count,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(se.status,'active')) = 'active')::int AS active_count
         FROM student_enrollments se
         JOIN branches b ON b.id = se.branch_id
         JOIN student_profiles sp ON sp.id = se.student_id
         ${whereSql}`,
        params
      ),
      query(
        `SELECT b.id AS branch_id, b.code, b.name,
                COUNT(se.id)::int AS enrolled_count,
                COALESCE(byc.total_capacity, b.seat_capacity, 0) AS capacity,
                COUNT(DISTINCT se.section_id)::int AS sections_used
         FROM branches b
         LEFT JOIN branch_year_configurations byc ON byc.branch_id = b.id AND ($1::int IS NULL OR byc.academic_year_id = $1)
         LEFT JOIN student_enrollments se ON se.branch_id = b.id
           AND ($1::int IS NULL OR se.academic_year_id = $1)
           AND COALESCE(LOWER(se.status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred')
         WHERE b.is_deleted = FALSE
           ${branchId ? `AND b.id = ${Number(branchId)}` : ''}
         GROUP BY b.id, b.code, b.name, byc.total_capacity, b.seat_capacity, b.display_order
         ORDER BY b.display_order ASC, b.id ASC`,
        [yearId]
      ),
      query(
        `SELECT COUNT(*)::int AS total
         FROM student_enrollments se
         JOIN branches b ON b.id = se.branch_id
         JOIN student_profiles sp ON sp.id = se.student_id
         ${whereSql}`,
        params
      ),
      query(
        `SELECT se.id AS enrollment_id, se.student_id, se.roll_number, se.status AS enrollment_status,
                se.enrollment_date, b.id AS branch_id, b.code AS branch_code, b.name AS branch_name,
                sec.id AS section_id, sec.name AS section_name, y.name AS study_year_name,
                sp.admission_number, sp.first_name, sp.last_name, sp.gender, sp.primary_phone
         FROM student_enrollments se
         JOIN branches b ON b.id = se.branch_id
         JOIN student_profiles sp ON sp.id = se.student_id
         LEFT JOIN sections sec ON sec.id = se.section_id
         LEFT JOIN years y ON y.id = se.year_id
         ${whereSql}
         ORDER BY b.display_order ASC, sec.name ASC NULLS LAST, sp.first_name ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, safeLimit, offset]
      ),
    ]);

    return {
      academicYear: year,
      summary: summaryRes.rows[0] || { total_students: 0, male_count: 0, female_count: 0, active_count: 0 },
      byBranch: byBranchRes.rows,
      students: studentsRes.rows,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: countRes.rows[0]?.total || 0,
        totalPages: Math.max(1, Math.ceil((countRes.rows[0]?.total || 0) / safeLimit)),
      },
    };
  },

  async getAttendanceSummary({ branchId = null, academicYearId = null } = {}) {
    if (branchId) await ensureBranchExists(null, branchId);
    const year = await resolveAcademicYearId(null, academicYearId);
    const yearId = year?.id || null;

    const [byBranchRes, monthlyRes, lowAttRes] = await Promise.all([
      query(
        `SELECT
           b.id AS branch_id, b.code, b.name,
           COUNT(DISTINCT ats.id)::int AS total_sessions,
           COUNT(ar.id)::int AS total_marks,
           COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::int AS present_marks,
           COUNT(ar.id) FILTER (WHERE LOWER(ar.status) = 'absent')::int AS absent_marks,
           CASE WHEN COUNT(ar.id) > 0
             THEN ROUND((COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::numeric / COUNT(ar.id)) * 100, 1)
             ELSE 0 END AS attendance_pct
         FROM branches b
         LEFT JOIN attendance_sessions ats ON ats.branch_id = b.id AND ($1::int IS NULL OR ats.academic_year_id = $1)
         LEFT JOIN attendance_records ar ON ar.session_id = ats.id
         WHERE b.is_deleted = FALSE
           ${branchId ? `AND b.id = ${Number(branchId)}` : ''}
         GROUP BY b.id, b.code, b.name, b.display_order
         ORDER BY b.display_order ASC, b.id ASC`,
        [yearId]
      ),
      query(
        `SELECT
           TO_CHAR(DATE_TRUNC('month', ats.session_date), 'YYYY-MM') AS month_key,
           COUNT(ar.id)::int AS total_marks,
           COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::int AS present_marks,
           CASE WHEN COUNT(ar.id) > 0
             THEN ROUND((COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::numeric / COUNT(ar.id)) * 100, 1)
             ELSE 0 END AS attendance_pct
         FROM attendance_sessions ats
         JOIN attendance_records ar ON ar.session_id = ats.id
         WHERE ($1::int IS NULL OR ats.academic_year_id = $1)
           ${branchId ? `AND ats.branch_id = ${Number(branchId)}` : ''}
         GROUP BY DATE_TRUNC('month', ats.session_date)
         ORDER BY month_key ASC`,
        [yearId]
      ),
      query(
        `WITH stu_att AS (
           SELECT se.student_id, se.branch_id,
                  COUNT(ar.id)::int AS total_days,
                  COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::int AS present_days
           FROM student_enrollments se
           JOIN attendance_sessions ats ON ats.branch_id = se.branch_id AND ($1::int IS NULL OR ats.academic_year_id = $1)
           JOIN attendance_records ar ON ar.session_id = ats.id AND ar.student_id = se.student_id
           WHERE COALESCE(LOWER(se.status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred')
             ${branchId ? `AND se.branch_id = ${Number(branchId)}` : ''}
           GROUP BY se.student_id, se.branch_id
           HAVING COUNT(ar.id) > 0 AND (COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::numeric / COUNT(ar.id)) < 0.75
         )
         SELECT branch_id, COUNT(*)::int AS below_75_count FROM stu_att GROUP BY branch_id`,
        [yearId]
      ),
    ]);

    const lowMap = new Map(lowAttRes.rows.map((r) => [r.branch_id, r.below_75_count]));
    return {
      academicYear: year,
      branches: byBranchRes.rows.map((r) => ({
        ...r,
        below_75_count: lowMap.get(r.branch_id) || 0,
      })),
      monthlyTrend: monthlyRes.rows,
    };
  },

  async getExaminationSummary({ branchId = null, academicYearId = null } = {}) {
    if (branchId) await ensureBranchExists(null, branchId);
    const year = await resolveAcademicYearId(null, academicYearId);
    const yearId = year?.id || null;

    const [byBranchRes, examsListRes] = await Promise.all([
      query(
        `SELECT
           b.id AS branch_id, b.code, b.name,
           COUNT(DISTINCT es.examination_id)::int AS exams_count,
           COUNT(m.id)::int AS entries_count,
           COUNT(m.id) FILTER (WHERE COALESCE(m.is_absent, FALSE) = FALSE AND m.marks_obtained >= COALESCE(es.passing_marks, 35))::int AS passed_count,
           COUNT(m.id) FILTER (WHERE COALESCE(m.is_absent, FALSE) = TRUE OR m.marks_obtained < COALESCE(es.passing_marks, 35))::int AS failed_or_absent_count,
           ROUND(AVG(CASE WHEN COALESCE(m.is_absent, FALSE) = FALSE AND COALESCE(es.maximum_marks, 100) > 0
             THEN (m.marks_obtained / es.maximum_marks) * 100 ELSE NULL END), 1) AS avg_percentage,
           CASE WHEN COUNT(m.id) > 0
             THEN ROUND((COUNT(m.id) FILTER (WHERE COALESCE(m.is_absent, FALSE) = FALSE AND m.marks_obtained >= COALESCE(es.passing_marks, 35))::numeric / COUNT(m.id)) * 100, 1)
             ELSE 0 END AS pass_rate_pct
         FROM branches b
         LEFT JOIN examination_subjects es ON es.branch_id = b.id
         LEFT JOIN examinations ex ON ex.id = es.examination_id AND ($1::int IS NULL OR ex.academic_year_id = $1)
         LEFT JOIN marks m ON m.examination_subject_id = es.id AND ex.id IS NOT NULL
         WHERE b.is_deleted = FALSE
           ${branchId ? `AND b.id = ${Number(branchId)}` : ''}
         GROUP BY b.id, b.code, b.name, b.display_order
         ORDER BY b.display_order ASC, b.id ASC`,
        [yearId]
      ),
      query(
        `SELECT ex.id, ex.title, ex.name, ex.exam_type, ex.start_date, ex.end_date, ex.is_published, ex.status,
                COUNT(DISTINCT es.id)::int AS subject_papers_count
         FROM examinations ex
         JOIN examination_subjects es ON es.examination_id = ex.id
         WHERE ($1::int IS NULL OR ex.academic_year_id = $1)
           ${branchId ? `AND es.branch_id = ${Number(branchId)}` : ''}
         GROUP BY ex.id
         ORDER BY ex.start_date DESC NULLS LAST, ex.id DESC
         LIMIT 20`,
        [yearId]
      ),
    ]);

    return {
      academicYear: year,
      branches: byBranchRes.rows.map((r) => ({
        ...r,
        avg_percentage: Number(r.avg_percentage || 0),
        pass_rate_pct: Number(r.pass_rate_pct || 0),
      })),
      examinations: examsListRes.rows,
    };
  },

  async getFeeOverview({ branchId = null, academicYearId = null } = {}) {
    if (branchId) await ensureBranchExists(null, branchId);
    const year = await resolveAcademicYearId(null, academicYearId);
    const yearId = year?.id || null;

    // Strictly sums verified/completed payments only — NEVER treats pending/unverified offline UTRs as paid revenue.
    const res = await query(
      `WITH enrolled_students AS (
         SELECT DISTINCT se.student_id, se.branch_id, se.academic_year_id
         FROM student_enrollments se
         WHERE ($1::int IS NULL OR se.academic_year_id = $1)
           AND COALESCE(LOWER(se.status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred')
       ),
       verified_payments AS (
         SELECT p.student_fee_account_id, SUM(p.amount) AS verified_paid
         FROM payments p
         WHERE LOWER(COALESCE(p.status,'')) IN ('completed', 'verified', 'success', 'captured')
            OR LOWER(COALESCE(p.verification_status,'')) = 'verified'
         GROUP BY p.student_fee_account_id
       ),
       pending_utrs AS (
         SELECT sfa.student_id, COUNT(*)::int AS pending_count, COALESCE(SUM(p.amount), 0) AS pending_amount
         FROM payments p
         JOIN student_fee_accounts sfa ON sfa.id = p.student_fee_account_id
         WHERE LOWER(COALESCE(p.verification_status,'')) IN ('pending', 'submitted')
            OR LOWER(COALESCE(p.status,'')) IN ('pending', 'submitted', 'under_verification')
         GROUP BY sfa.student_id
       )
       SELECT
         b.id AS branch_id, b.code, b.name,
         COUNT(DISTINCT es.student_id)::int AS enrolled_students,
         COALESCE(SUM(COALESCE(sfa.net_payable, sfa.total_fee, 0)), 0)::numeric(14,2) AS total_expected_fee,
         COALESCE(SUM(COALESCE(vp.verified_paid, 0)), 0)::numeric(14,2) AS total_verified_collected,
         COALESCE(SUM(GREATEST(0, COALESCE(sfa.net_payable, sfa.total_fee, 0) - COALESCE(vp.verified_paid, 0))), 0)::numeric(14,2) AS total_pending_dues,
         COALESCE(SUM(COALESCE(sfa.scholarship_discount, 0) + COALESCE(sfa.concession_amount, 0)), 0)::numeric(14,2) AS total_concessions,
         COALESCE(SUM(COALESCE(pu.pending_amount, 0)), 0)::numeric(14,2) AS unverified_utr_pending_amount
       FROM branches b
       LEFT JOIN enrolled_students es ON es.branch_id = b.id
       LEFT JOIN student_fee_accounts sfa ON sfa.student_id = es.student_id
         AND ($1::int IS NULL OR sfa.academic_year_id = $1)
       LEFT JOIN verified_payments vp ON vp.student_fee_account_id = sfa.id
       LEFT JOIN pending_utrs pu ON pu.student_id = es.student_id
       WHERE b.is_deleted = FALSE
         ${branchId ? `AND b.id = ${Number(branchId)}` : ''}
       GROUP BY b.id, b.code, b.name, b.display_order
       ORDER BY b.display_order ASC, b.id ASC`,
      [yearId]
    );

    const branches = res.rows.map((r) => {
      const expected = Number(r.total_expected_fee || 0);
      const collected = Number(r.total_verified_collected || 0);
      return {
        ...r,
        total_expected_fee: expected,
        total_verified_collected: collected,
        total_pending_dues: Number(r.total_pending_dues || 0),
        total_concessions: Number(r.total_concessions || 0),
        unverified_utr_pending_amount: Number(r.unverified_utr_pending_amount || 0),
        collection_pct: expected > 0 ? Number(((collected / expected) * 100).toFixed(1)) : 0,
      };
    });

    const totals = branches.reduce(
      (acc, r) => ({
        totalExpected: acc.totalExpected + r.total_expected_fee,
        totalCollected: acc.totalCollected + r.total_verified_collected,
        totalPending: acc.totalPending + r.total_pending_dues,
        totalConcessions: acc.totalConcessions + r.total_concessions,
        unverifiedUtrPending: acc.unverifiedUtrPending + r.unverified_utr_pending_amount,
      }),
      { totalExpected: 0, totalCollected: 0, totalPending: 0, totalConcessions: 0, unverifiedUtrPending: 0 }
    );

    return { academicYear: year, branches, totals };
  },

  async compareBranches({ branchIds = [], academicYearId = null } = {}) {
    const year = await resolveAcademicYearId(null, academicYearId);
    const yearId = year?.id || null;
    const filterIds = branchIds.length ? branchIds.map(Number).filter((n) => Number.isInteger(n) && n > 0) : null;

    const cacheKey = `branches:compare:${yearId || 'all'}:${filterIds ? filterIds.join(',') : 'all'}`;
    return cache.wrap(cacheKey, 15000, async () => {
      const [attData, examData, feeData, metaRes] = await Promise.all([
        this.getAttendanceSummary({ academicYearId: yearId }),
        this.getExaminationSummary({ academicYearId: yearId }),
        this.getFeeOverview({ academicYearId: yearId }),
        query(
          `SELECT
             b.id AS branch_id, b.code, b.name, b.status, b.is_active,
             COALESCE(byc.total_capacity, b.seat_capacity, 0) AS total_capacity,
             COALESCE(byc.admission_capacity, b.seat_capacity, 0) AS admission_capacity,
             COALESCE(byc.is_admission_open, b.is_active) AS is_admission_open,
             COALESCE(NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), b.coordinator_name) AS coordinator_name,
             (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.branch_id = b.id AND ($1::int IS NULL OR se.academic_year_id = $1)
               AND COALESCE(LOWER(se.status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred')) AS enrolled_students,
             (SELECT COUNT(DISTINCT fa.faculty_id)::int FROM faculty_assignments fa WHERE fa.branch_id = b.id AND COALESCE(fa.status,'active') = 'active'
               AND ($1::int IS NULL OR fa.academic_year_id = $1)) AS faculty_count,
             (SELECT COUNT(*)::int FROM branch_sections bsec WHERE bsec.branch_id = b.id AND bsec.is_active = TRUE
               AND ($1::int IS NULL OR bsec.academic_year_id = $1)) AS section_count,
             (SELECT COUNT(DISTINCT bsub.subject_id)::int FROM branch_subjects bsub WHERE bsub.branch_id = b.id AND bsub.is_active = TRUE
               AND ($1::int IS NULL OR bsub.academic_year_id = $1)) AS subject_count
           FROM branches b
           LEFT JOIN branch_year_configurations byc ON byc.branch_id = b.id AND ($1::int IS NULL OR byc.academic_year_id = $1)
           LEFT JOIN branch_coordinator_assignments bca ON bca.branch_id = b.id AND bca.is_active = TRUE AND bca.is_primary = TRUE
             AND ($1::int IS NULL OR bca.academic_year_id IS NULL OR bca.academic_year_id = $1)
           LEFT JOIN faculty_profiles fp ON fp.id = COALESCE(bca.faculty_id, b.coordinator_id)
           WHERE b.is_deleted = FALSE
             ${filterIds ? `AND b.id = ANY($2::int[])` : ''}
           ORDER BY b.display_order ASC, b.id ASC`,
          filterIds ? [yearId, filterIds] : [yearId]
        ),
      ]);

      const attMap = new Map(attData.branches.map((r) => [r.branch_id, r]));
      const examMap = new Map(examData.branches.map((r) => [r.branch_id, r]));
      const feeMap = new Map(feeData.branches.map((r) => [r.branch_id, r]));

      const comparison = metaRes.rows.map((m) => {
        const cap = Number(m.total_capacity || 0);
        const enrolled = Number(m.enrolled_students || 0);
        const att = attMap.get(m.branch_id) || {};
        const exam = examMap.get(m.branch_id) || {};
        const fee = feeMap.get(m.branch_id) || {};
        return {
          ...m,
          available_seats: Math.max(0, cap - enrolled),
          seat_utilization_pct: cap > 0 ? Number(((enrolled / cap) * 100).toFixed(1)) : 0,
          attendance_pct: Number(att.attendance_pct || 0),
          below_75_attendance_count: Number(att.below_75_count || 0),
          exam_pass_rate_pct: Number(exam.pass_rate_pct || 0),
          exam_avg_pct: Number(exam.avg_percentage || 0),
          fee_expected: Number(fee.total_expected_fee || 0),
          fee_collected: Number(fee.total_verified_collected || 0),
          fee_pending: Number(fee.total_pending_dues || 0),
          fee_collection_pct: Number(fee.collection_pct || 0),
        };
      });

      return { academicYear: year, comparison };
    });
  },
};
