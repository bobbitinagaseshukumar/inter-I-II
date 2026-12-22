import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { sendTransactionalEmail } from '../email.service.js';
import { invalidateExamCaches } from './examPlanning.service.js';
import { HomepageSourceEventListener } from '../homepageUpdates.service.js';

export const ResultsAnalyticsService = {
  // ------------------ 1. Grading Schemes (Overlap Validation) ------------------
  async listGradingSchemes() {
    const [schemes, ranges] = await Promise.all([
      query('SELECT * FROM grading_schemes WHERE is_active = TRUE ORDER BY is_default DESC, created_at DESC'),
      query('SELECT * FROM grade_scales ORDER BY minimum_percentage DESC'),
    ]);
    return schemes.rows.map((s) => ({
      ...s,
      ranges: ranges.rows.filter((r) => r.scheme_id === s.id || !r.scheme_id),
    }));
  },

  async createGradingScheme(payload, actor) {
    // Reject overlapping percentage bounds cleanly
    const sorted = [...payload.ranges].sort((a, b) => Number(a.minPct) - Number(b.minPct));
    for (let i = 0; i < sorted.length; i++) {
      if (Number(sorted[i].maxPct) < Number(sorted[i].minPct)) {
        throw ApiError.badRequest(`Grade "${sorted[i].letterGrade}" max% cannot be below min%`);
      }
      if (i > 0 && Number(sorted[i].minPct) <= Number(sorted[i - 1].maxPct)) {
        throw ApiError.conflict(
          `Grade range overlap detected between "${sorted[i - 1].letterGrade}" (${sorted[i - 1].minPct}-${sorted[i - 1].maxPct}) and "${sorted[i].letterGrade}" (${sorted[i].minPct}-${sorted[i].maxPct})`,
          'GRADE_RANGE_OVERLAP'
        );
      }
    }

    return withTransaction(async (client) => {
      if (payload.isDefault) {
        await client.query('UPDATE grading_schemes SET is_default = FALSE WHERE is_default = TRUE');
      }
      const scheme = (
        await client.query(
          `INSERT INTO grading_schemes (institution_id, scheme_name, description, pass_rule, overall_minimum_percentage, distinction_percentage, is_default, created_by)
           VALUES (1,$1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [payload.schemeName, payload.description || null, payload.passRule, payload.overallMinimumPercentage, payload.distinctionPercentage, Boolean(payload.isDefault), actor?.id || null]
        )
      ).rows[0];

      for (const r of sorted) {
        await client.query(
          `INSERT INTO grade_scales (scheme_id, grade_name, letter_grade, minimum_percentage, maximum_percentage, grade_points, description, is_pass)
           VALUES ($1,$2,$2,$3,$4,$5,$6,$7)`,
          [scheme.id, r.letterGrade, r.minPct, r.maxPct, r.gradePoints, r.description || null, Boolean(r.isPass)]
        );
      }
      await client.query(
        `INSERT INTO grading_policy_versions (scheme_id, version_number, snapshot_json, created_by)
         VALUES ($1, 1, $2, $3) ON CONFLICT (scheme_id, version_number) DO NOTHING`,
        [scheme.id, JSON.stringify({ ...scheme, ranges: sorted }), actor?.id || null]
      ).catch(() => {});
      return scheme;
    });
  },

  resolveGrade(pct, scales) {
    const sorted = [...scales].sort((a, b) => Number(b.minimum_percentage) - Number(a.minimum_percentage));
    for (const s of sorted) {
      if (pct >= Number(s.minimum_percentage) && pct <= Number(s.maximum_percentage) + 0.001) {
        return { grade: s.letter_grade || s.grade_name, points: Number(s.grade_points || 0), isPass: Boolean(s.is_pass) };
      }
    }
    const lowest = sorted[sorted.length - 1];
    return { grade: lowest?.letter_grade || 'F', points: 0, isPass: false };
  },

  // ------------------ 2. Canonical Result Calculation (Approved Marks Only!) ------------------
  async calculateResults(examinationId, actor) {
    const exam = (await query('SELECT * FROM examinations WHERE id = $1', [examinationId])).rows[0];
    if (!exam) throw ApiError.notFound('Examination not found');

    const [regsRes, schedRes, marksRes, schemesRes, settingsRes] = await Promise.all([
      query(
        `SELECT er.*, se.branch_id, se.year_id, se.section_id
         FROM examination_registrations er
         LEFT JOIN student_enrollments se ON se.id = er.enrollment_id
         WHERE er.examination_id = $1 AND er.registration_status IN ('registered','approved')`,
        [examinationId]
      ),
      query(
        `SELECT es.*, sub.code AS subject_code, sub.name AS subject_name
         FROM examination_subjects es JOIN subjects sub ON sub.id = es.subject_id
         WHERE es.examination_id = $1`,
        [examinationId]
      ),
      // STRICT RULE: ONLY include approved/published sessions! Never include unverified draft/submitted marks!
      query(
        `SELECT sm.*, ats.status AS session_status, ats.examination_subject_id, ats.component_category
         FROM student_marks sm
         JOIN assessment_sessions ats ON ats.id = sm.assessment_session_id
         WHERE sm.examination_id = $1 AND ats.status IN ('approved','published')`,
        [examinationId]
      ),
      this.listGradingSchemes(),
      query('SELECT * FROM examination_settings WHERE institution_id = 1 LIMIT 1'),
    ]);

    const scheme =
      schemesRes.find((s) => s.id === exam.grading_scheme_id) ||
      schemesRes.find((s) => s.is_default) ||
      schemesRes[0] || { pass_rule: 'ALL_SUBJECTS_PASS', overall_minimum_percentage: 35, ranges: [] };
    const settings = settingsRes.rows[0] || { tie_handling_rule: 'DENSE_RANK', require_all_subjects_pass: true };

    const marksByStuSub = new Map();
    for (const m of marksRes.rows) {
      const k = `${m.student_id}:${m.examination_subject_id}`;
      (marksByStuSub.get(k) || marksByStuSub.set(k, []).get(k)).push(m);
    }

    const calculated = [];

    await withTransaction(async (client) => {
      // Snapshot active grading scheme version for reproducible historical results
      let policyVersionId = null;
      if (scheme.id) {
        const pvRow = (
          await client.query(
            `SELECT id FROM grading_policy_versions WHERE scheme_id = $1 ORDER BY version_number DESC LIMIT 1`,
            [scheme.id]
          )
        ).rows[0];
        if (pvRow) {
          policyVersionId = pvRow.id;
        } else {
          const insPv = (
            await client.query(
              `INSERT INTO grading_policy_versions (scheme_id, version_number, snapshot_json, created_by)
               VALUES ($1, 1, $2, $3) ON CONFLICT (scheme_id, version_number) DO NOTHING RETURNING id`,
              [scheme.id, JSON.stringify(scheme), actor?.id || null]
            ).catch(() => ({ rows: [] }))
          ).rows[0];
          policyVersionId = insPv?.id || null;
        }
      }

      for (const r of regsRes.rows) {
        const expectedSubs = schedRes.rows.filter((es) => (!es.branch_id || !r.branch_id || Number(es.branch_id) === Number(r.branch_id)) && (!es.section_id || !r.section_id || Number(es.section_id) === Number(r.section_id)));
        let totalObtained = 0;
        let totalMax = 0;
        let passedCnt = 0;
        let failedCnt = 0;
        let incompleteCnt = 0;
        let weightedPoints = 0;
        let totalCredits = 0;
        const breakdown = [];
        const missing = [];

        for (const es of expectedSubs) {
          const list = marksByStuSub.get(`${r.student_id}:${es.id}`) || [];
          const subCredits = Math.max(0, Number(es.credits ?? 1));
          if (!list.length) {
            incompleteCnt++;
            missing.push({ examinationSubjectId: es.id, subjectName: es.subject_name, reason: 'Approved marks missing' });
            breakdown.push({ examinationSubjectId: es.id, subjectCode: es.subject_code, subjectName: es.subject_name, maxMarks: Number(es.maximum_marks), obtainedMarks: null, status: 'INCOMPLETE', credits: subCredits });
            totalMax += Number(es.maximum_marks);
            continue;
          }

          const subObtained = list.reduce((sum, x) => sum + Number(x.marks_obtained || 0), 0);
          const subMax = Number(es.maximum_marks);
          const subPassMin = Number(es.passing_marks || 0);
          const subAbsent = list.every((x) => x.marks_status === 'absent');
          const subPct = subMax > 0 ? Number(((subObtained * 100) / subMax).toFixed(2)) : 0;
          const gInfo = this.resolveGrade(subPct, scheme.ranges || []);
          const subPass = !subAbsent && subObtained >= subPassMin;

          if (subPass) passedCnt++;
          else failedCnt++;

          const pts = subPass ? Number(gInfo.points || 0) : 0;
          weightedPoints += pts * subCredits;
          totalCredits += subCredits;

          totalObtained += subObtained;
          totalMax += subMax;
          breakdown.push({
            examinationSubjectId: es.id,
            subjectCode: es.subject_code,
            subjectName: es.subject_name,
            maxMarks: subMax,
            passingMarks: subPassMin,
            obtainedMarks: Number(subObtained.toFixed(2)),
            percentage: subPct,
            grade: subPass ? gInfo.grade : 'F',
            gradePoints: pts,
            credits: subCredits,
            status: subAbsent ? 'ABSENT' : subPass ? 'PASS' : 'FAIL',
          });
        }

        const overallPct = totalMax > 0 ? Number(((totalObtained * 100) / totalMax).toFixed(2)) : 0;
        const overallGrade = this.resolveGrade(overallPct, scheme.ranges || []);
        const gpa = totalCredits > 0 ? Number((weightedPoints / totalCredits).toFixed(2)) : 0;

        // Cumulative CGPA across student's previously published results + current exam
        const prevGpaRow = (
          await client.query(
            `SELECT COALESCE(AVG(gpa), 0)::numeric AS avg_gpa, COUNT(*)::int AS cnt
             FROM student_exam_results
             WHERE student_id = $1 AND examination_id <> $2 AND is_published = TRUE AND gpa IS NOT NULL AND gpa > 0`,
            [r.student_id, examinationId]
          )
        ).rows[0];
        const cgpa = prevGpaRow?.cnt > 0
          ? Number((((Number(prevGpaRow.avg_gpa) * prevGpaRow.cnt) + gpa) / (prevGpaRow.cnt + 1)).toFixed(2))
          : gpa;

        let resultStatus = 'INCOMPLETE';
        if (incompleteCnt === 0 && expectedSubs.length > 0) {
          const requireAllSubPass = scheme.pass_rule === 'ALL_SUBJECTS_PASS' || settings.require_all_subjects_pass;
          const passedAll = requireAllSubPass ? failedCnt === 0 && overallPct >= Number(scheme.overall_minimum_percentage || 0) : overallPct >= Number(scheme.overall_minimum_percentage || 0);
          resultStatus = passedAll ? 'PASS' : 'FAIL';
        }

        const up = (
          await client.query(
            `INSERT INTO student_exam_results (
               examination_id, student_id, enrollment_id, academic_year_id, branch_id, year_id, section_id,
               total_marks, maximum_marks, percentage, grade, grade_points, gpa, cgpa, backlog_count,
               grading_policy_version_id, grading_scheme_snapshot, result_lifecycle_status,
               subjects_passed, subjects_failed, subjects_incomplete, result_status,
               subject_breakdown_json, missing_components_json, calculated_at, updated_at
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'CALCULATED',$18,$19,$20,$21,$22,$23,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
             ON CONFLICT (examination_id, student_id) DO UPDATE SET
               total_marks = EXCLUDED.total_marks, maximum_marks = EXCLUDED.maximum_marks,
               percentage = EXCLUDED.percentage, grade = EXCLUDED.grade, grade_points = EXCLUDED.grade_points,
               gpa = EXCLUDED.gpa, cgpa = EXCLUDED.cgpa, backlog_count = EXCLUDED.backlog_count,
               grading_policy_version_id = EXCLUDED.grading_policy_version_id,
               grading_scheme_snapshot = EXCLUDED.grading_scheme_snapshot,
               result_lifecycle_status = 'CALCULATED',
               subjects_passed = EXCLUDED.subjects_passed, subjects_failed = EXCLUDED.subjects_failed,
               subjects_incomplete = EXCLUDED.subjects_incomplete, result_status = EXCLUDED.result_status,
               subject_breakdown_json = EXCLUDED.subject_breakdown_json, missing_components_json = EXCLUDED.missing_components_json,
               calculated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [
              examinationId, r.student_id, r.enrollment_id, exam.academic_year_id, r.branch_id, r.year_id, r.section_id,
              Number(totalObtained.toFixed(2)), Number(totalMax.toFixed(2)), overallPct,
              resultStatus === 'PASS' ? overallGrade.grade : resultStatus === 'FAIL' ? 'F' : 'INC',
              resultStatus === 'PASS' ? overallGrade.points : 0,
              gpa, cgpa, failedCnt,
              policyVersionId, JSON.stringify({ schemeId: scheme.id, schemeName: scheme.scheme_name, passRule: scheme.pass_rule }),
              passedCnt, failedCnt, incompleteCnt, resultStatus,
              JSON.stringify(breakdown), JSON.stringify(missing),
            ]
          )
        ).rows[0];
        calculated.push(up);
      }

      // Compute College, Branch, Section Ranks ONLY for completed PASS results (respecting tie rule)
      const rankFn = settings.tie_handling_rule === 'STANDARD_RANK' ? 'RANK()' : 'DENSE_RANK()';
      await client.query(
        `WITH ranked AS (
           SELECT id,
                  ${rankFn} OVER (ORDER BY percentage DESC, total_marks DESC) AS r_college,
                  ${rankFn} OVER (PARTITION BY branch_id ORDER BY percentage DESC, total_marks DESC) AS r_branch,
                  ${rankFn} OVER (PARTITION BY section_id ORDER BY percentage DESC, total_marks DESC) AS r_section
           FROM student_exam_results
           WHERE examination_id = $1 AND result_status = 'PASS'
         )
         UPDATE student_exam_results ser
         SET rank_college = rk.r_college, rank_branch = rk.r_branch, rank_section = rk.r_section
         FROM ranked rk WHERE ser.id = rk.id`,
        [examinationId]
      );
    });

    invalidateExamCaches();
    return {
      examinationId,
      processed: calculated.length,
      totalCalculated: calculated.length,
      passedCount: calculated.filter((c) => c.result_status === 'PASS').length,
      failedCount: calculated.filter((c) => c.result_status === 'FAIL').length,
      incompleteCount: calculated.filter((c) => c.result_status === 'INCOMPLETE').length,
      results: calculated,
    };
  },

  // ------------------ 3. Result Publication & Locked History ------------------
  async publishResults(examinationId, { allowPartialOverride = false, allowPartialPublication = false, createHomepageAnnouncement = true, remarks = '' }, actor) {
    const calcSummary = await this.calculateResults(examinationId, actor);
    if (calcSummary.incompleteCount > 0 && !allowPartialOverride && !allowPartialPublication) {
      throw ApiError.conflict(
        `Cannot publish examination results: ${calcSummary.incompleteCount} student result(s) remain INCOMPLETE due to unapproved/missing marks.`,
        'INCOMPLETE_RESULTS_BLOCK_PUBLISH'
      );
    }

    const out = await withTransaction(async (client) => {
      const ex = (
        await client.query(
          "UPDATE examinations SET results_published = TRUE, is_published = TRUE, status = 'Published', result_lifecycle_status = 'PUBLISHED', published_at = CURRENT_TIMESTAMP, updated_by = $2 WHERE id = $1 RETURNING *",
          [examinationId, actor?.id || null]
        )
      ).rows[0];

      await client.query("UPDATE student_exam_results SET is_published = TRUE, result_lifecycle_status = 'PUBLISHED', published_at = CURRENT_TIMESTAMP, published_by = $2 WHERE examination_id = $1", [examinationId, actor?.id || null]);
      await client.query("UPDATE assessment_sessions SET status = 'published' WHERE examination_id = $1 AND status = 'approved'", [examinationId]);

      const prevVer = (await client.query('SELECT COALESCE(MAX(version_number), 0)::int AS mv FROM result_publications WHERE academic_year_id = $1', [ex.academic_year_id])).rows[0].mv;
      await client.query(
        `INSERT INTO result_publications (academic_year_id, published_by, publication_status, version_number)
         VALUES ($1,$2,'published',$3)`,
        [ex.academic_year_id, actor?.id || null, prevVer + 1]
      );

      // Snapshot report cards & notify students/parents
      const college = (await client.query('SELECT * FROM college_settings LIMIT 1')).rows[0] || { college_name: 'College Portal' };
      const finalRows = (
        await client.query(
          `SELECT ser.*, sp.first_name, sp.last_name, sp.admission_number, sp.profile_photo_url, sp.user_id, sp.college_email,
                  se.roll_number, b.code AS branch_code, b.name AS branch_name, y.name AS year_name, s.code AS section_code
           FROM student_exam_results ser
           JOIN student_profiles sp ON sp.id = ser.student_id
           LEFT JOIN student_enrollments se ON se.id = ser.enrollment_id
           LEFT JOIN branches b ON b.id = ser.branch_id
           LEFT JOIN years y ON y.id = ser.year_id
           LEFT JOIN sections s ON s.id = ser.section_id
           WHERE ser.examination_id = $1`,
          [examinationId]
        )
      ).rows;

      const recipients = [];
      for (const fr of finalRows) {
        const rcNo = `RC-${examinationId}-${fr.admission_number || fr.student_id.slice(0, 6).toUpperCase()}`;
        await client.query(
          `INSERT INTO report_card_records (examination_id, student_id, result_id, report_card_number, snapshot_json, generated_by)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (examination_id, student_id) DO UPDATE SET
             result_id = EXCLUDED.result_id, snapshot_json = EXCLUDED.snapshot_json, generated_at = CURRENT_TIMESTAMP`,
          [
            examinationId, fr.student_id, fr.id, rcNo,
            JSON.stringify({
              collegeName: college.college_name,
              collegeLogoUrl: college.logo_url || null,
              reportCardNumber: rcNo,
              examinationTitle: ex.title,
              studentName: `${fr.first_name} ${fr.last_name || ''}`.trim(),
              admissionNumber: fr.admission_number,
              rollNumber: fr.roll_number,
              photoUrl: fr.profile_photo_url,
              branch: fr.branch_name || fr.branch_code,
              year: fr.year_name,
              section: fr.section_code,
              totalMarks: fr.total_marks,
              maximumMarks: fr.maximum_marks,
              percentage: fr.percentage,
              grade: fr.grade,
              resultStatus: fr.result_status,
              rankBranch: fr.rank_branch,
              subjects: fr.subject_breakdown_json,
            }),
            actor?.id || null,
          ]
        );
        if (fr.user_id) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
             VALUES ($1,$2,$3,'EXAM_RESULT_PUBLISHED','/dashboard/student/marks')`,
            [fr.user_id, `Results Published: ${ex.title}`, `Your result (${fr.percentage}% — ${fr.result_status}) is now published.`]
          );
          if (fr.college_email) recipients.push({ userId: fr.user_id, email: fr.college_email, name: fr.first_name, exam: ex.title, pct: fr.percentage, status: fr.result_status });
          await client.query(
            `INSERT INTO examination_notifications (examination_id, recipient_user_id, recipient_email, recipient_role, notification_type, event_key, subject, message, delivery_status)
             VALUES ($1,$2,$3,'student','RESULTS_PUBLISHED',$4,$5,$6,'SENT')
             ON CONFLICT (event_key) DO NOTHING`,
            [examinationId, fr.user_id, fr.college_email || null, `RESULT_PUB:${examinationId}:${fr.student_id}`, `Results Published: ${ex.title}`, `Result released: ${fr.percentage}% (${fr.result_status})`]
          ).catch(() => {});
        }
      }

      await client.query(
        `INSERT INTO examination_audit_logs (examination_id, actor_id, actor_role, action, entity_type, entity_id, details_json)
         VALUES ($1,$2,$3,'RESULTS_PUBLISHED','examinations',$4,$5)`,
        [examinationId, actor?.id || null, actor?.role || 'principal', String(examinationId), JSON.stringify({ publishedCount: finalRows.length, remarks })]
      );

      invalidateExamCaches();
      return { examination: ex, publishedCount: finalRows.length, recipients };
    });

    for (const r of out.recipients.slice(0, 15)) {
      await sendTransactionalEmail({
        to: r.email,
        subject: `Result Published: ${r.exam}`,
        textContent: `Dear ${r.name}, your result for ${r.exam} is published (${r.pct}% — ${r.status}). View and download your official report card in the student portal.`,
      }).catch(() => {});
    }

    if (createHomepageAnnouncement !== false) {
      await HomepageSourceEventListener.onExaminationResultsPublished(out.examination, actor).catch(() => {});
    }
    return out;
  },

  // ------------------ 4. Scoped Student & Parent Published Result Portals ------------------
  async getPublishedPortalResults(actor, { studentId = null, examinationId = null } = {}) {
    const role = String(actor?.role || '').toLowerCase();
    let targetStudentIds = [];

    if (role === 'student') {
      const own = (await query('SELECT id FROM student_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      if (!own || (studentId && own.id !== studentId)) {
        throw ApiError.forbidden('Students may only view their own published results', 'STUDENT_OWN_RESULTS_ONLY');
      }
      targetStudentIds = [own.id];
    } else if (role === 'parent') {
      const wards = (
        await query(
          `SELECT psl.student_id FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE pp.user_id = $1 AND ($2::uuid IS NULL OR psl.student_id = $2)`,
          [actor.id, studentId || null]
        )
      ).rows;
      if (!wards.length) {
        throw ApiError.forbidden('Parents may only view published results for linked children', 'PARENT_OWN_WARD_ONLY');
      }
      targetStudentIds = wards.map((w) => w.student_id);
    } else if (studentId) {
      targetStudentIds = [studentId];
    }

    const res = await query(
      `SELECT ser.*, e.title AS exam_title, ay.name AS academic_year_name,
              sp.first_name, sp.last_name, sp.admission_number, b.code AS branch_code, s.code AS section_code,
              rcr.report_card_number, rcr.snapshot_json AS report_card_snapshot
       FROM student_exam_results ser
       JOIN examinations e ON e.id = ser.examination_id
       LEFT JOIN academic_years ay ON ay.id = ser.academic_year_id
       JOIN student_profiles sp ON sp.id = ser.student_id
       LEFT JOIN branches b ON b.id = ser.branch_id
       LEFT JOIN sections s ON s.id = ser.section_id
       LEFT JOIN report_card_records rcr ON rcr.examination_id = ser.examination_id AND rcr.student_id = ser.student_id
       WHERE ser.is_published = TRUE
         AND ser.student_id = ANY($1::uuid[])
         AND ($2::int IS NULL OR ser.examination_id = $2)
       ORDER BY ser.published_at DESC`,
      [targetStudentIds, examinationId ? Number(examinationId) : null]
    );
    return res.rows;
  },

  async getRankings({ examinationId, branchId = null, sectionId = null } = {}, actor = null) {
    const role = String(actor?.role || '').toLowerCase();
    const isPortalViewer = ['student', 'parent'].includes(role);
    if (isPortalViewer) {
      const setRow = (await query('SELECT hide_public_ranks FROM examination_settings WHERE institution_id = 1 LIMIT 1')).rows[0];
      if (setRow?.hide_public_ranks) return [];
    }
    return (
      await query(
        `SELECT ser.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                b.code AS branch_code, s.code AS section_code, e.title AS exam_title
         FROM student_exam_results ser
         JOIN examinations e ON e.id = ser.examination_id
         JOIN student_profiles sp ON sp.id = ser.student_id
         LEFT JOIN branches b ON b.id = ser.branch_id
         LEFT JOIN sections s ON s.id = ser.section_id
         WHERE ($1::int IS NULL OR ser.examination_id = $1)
           AND ($2::int IS NULL OR ser.branch_id = $2)
           AND ($3::int IS NULL OR ser.section_id = $3)
           AND ($4::boolean = FALSE OR ser.is_published = TRUE)
           AND ser.result_status = 'PASS' AND ser.rank_college IS NOT NULL
         ORDER BY ser.rank_college ASC, ser.percentage DESC LIMIT 100`,
        [examinationId ? Number(examinationId) : null, branchId ? Number(branchId) : null, sectionId ? Number(sectionId) : null, isPortalViewer]
      )
    ).rows;
  },

  // ------------------ 5. Revaluation & Retotalling Workflow ------------------
  async submitRevaluation(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    let studentId = null;
    if (role === 'student') {
      studentId = (await query('SELECT id FROM student_profiles WHERE user_id = $1 LIMIT 1', [actor.id])).rows[0]?.id;
    } else if (role === 'parent') {
      studentId = (await query('SELECT psl.student_id FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id WHERE pp.user_id = $1 LIMIT 1', [actor.id])).rows[0]?.student_id;
    }
    if (!studentId) throw ApiError.forbidden('Valid student linkage required for revaluation request');

    const exam = (await query('SELECT id, results_published, is_published FROM examinations WHERE id = $1', [payload.examinationId])).rows[0];
    if (!exam || (!exam.results_published && !exam.is_published)) {
      throw ApiError.badRequest('Revaluation can only be submitted after examination results are published', 'RESULTS_NOT_PUBLISHED');
    }

    const setRow = (await query('SELECT revaluation_fee_amount, enable_revaluation FROM examination_settings WHERE institution_id = 1 LIMIT 1')).rows[0];
    if (setRow && !setRow.enable_revaluation) {
      throw ApiError.forbidden('Revaluation requests are currently disabled in institutional examination settings');
    }

    const dup = await query(
      `SELECT id FROM revaluation_requests WHERE examination_id = $1 AND student_id = $2 AND examination_subject_id IS NOT DISTINCT FROM $3 AND status = 'PENDING' LIMIT 1`,
      [payload.examinationId, studentId, payload.examinationSubjectId || null]
    );
    if (dup.rows.length) {
      throw ApiError.conflict('A pending revaluation request already exists for this examination/subject', 'DUPLICATE_REVALUATION_REQUEST');
    }

    let prevMarks = null;
    if (payload.studentMarksId) {
      prevMarks = (await query('SELECT marks_obtained FROM student_marks WHERE id = $1 AND student_id = $2', [payload.studentMarksId, studentId])).rows[0]?.marks_obtained ?? null;
    }

    const ins = (
      await query(
        `INSERT INTO revaluation_requests (
           examination_id, examination_subject_id, student_marks_id, student_id, request_type, reason,
           supporting_doc_url, previous_marks, fee_amount, status
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'PENDING') RETURNING *`,
        [payload.examinationId, payload.examinationSubjectId || null, payload.studentMarksId || null, studentId, payload.requestType, payload.reason, payload.supportingDocUrl || null, prevMarks, Number(setRow?.revaluation_fee_amount || 0)]
      )
    ).rows[0];

    return ins;
  },

  async reviewRevaluation(requestId, { decision, revisedMarks = null, remarks = '' }, actor) {
    const rev = await withTransaction(async (client) => {
      const rq = (await client.query('SELECT * FROM revaluation_requests WHERE id = $1 FOR UPDATE', [requestId])).rows[0];
      if (!rq) throw ApiError.notFound('Revaluation request not found');

      const upd = (
        await client.query(
          `UPDATE revaluation_requests
           SET status = $2, revised_marks = COALESCE($3, revised_marks), reviewer_remarks = $4,
               reviewed_by = $5, reviewed_at = CURRENT_TIMESTAMP, approved_by = $5, approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [requestId, decision, revisedMarks, remarks || null, actor?.id || null]
        )
      ).rows[0];

      if (['APPROVED', 'COMPLETED'].includes(decision) && revisedMarks !== null && rq.student_marks_id) {
        await client.query('UPDATE student_marks SET marks_obtained = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [rq.student_marks_id, revisedMarks, actor?.id || null]);
        await client.query(
          `INSERT INTO marks_audit_logs (student_marks_id, action, previous_values, new_values, changed_by, reason)
           VALUES ($1,'corrected',$2,$3,$4,$5)`,
          [rq.student_marks_id, JSON.stringify({ marks_obtained: rq.previous_marks }), JSON.stringify({ marks_obtained: revisedMarks }), actor?.id || null, `Revaluation ${decision}: ${remarks}`]
        );
      }
      return upd;
    });

    if (['APPROVED', 'COMPLETED'].includes(decision) && revisedMarks !== null) {
      await this.calculateResults(rev.examination_id, actor);
    }
    return rev;
  },

  // ------------------ 6. 18 Official Examination Reports ------------------
  async generateReport(reportType = 'pass_fail', filters = {}) {
    const exId = filters.examinationId ? Number(filters.examinationId) : null;
    const bId = filters.branchId ? Number(filters.branchId) : null;

    switch (reportType) {
      case 'registrations':
        return exId ? (await query('SELECT er.*, sp.admission_number, sp.first_name FROM examination_registrations er JOIN student_profiles sp ON sp.id = er.student_id WHERE er.examination_id = $1', [exId])).rows : [];
      case 'hall_tickets':
        return (await query('SELECT ht.hall_ticket_number, sp.admission_number, sp.first_name, ht.status, ht.generated_at FROM hall_tickets ht JOIN student_profiles sp ON sp.id = ht.student_id WHERE ($1::int IS NULL OR ht.examination_id = $1) ORDER BY ht.generated_at DESC LIMIT 200', [exId])).rows;
      case 'exam_attendance':
        return (await query('SELECT ear.*, sp.admission_number, sp.first_name FROM examination_attendance_records ear JOIN student_profiles sp ON sp.id = ear.student_id ORDER BY ear.created_at DESC LIMIT 200')).rows;
      case 'merit_list':
        return this.getRankings({ examinationId: exId, branchId: bId });
      case 'incomplete_results':
        return (await query("SELECT ser.*, sp.admission_number, sp.first_name FROM student_exam_results ser JOIN student_profiles sp ON sp.id = ser.student_id WHERE ser.result_status = 'INCOMPLETE' AND ($1::int IS NULL OR ser.examination_id = $1)", [exId])).rows;
      case 'revaluations':
        return (await query('SELECT rr.*, sp.admission_number, sp.first_name FROM revaluation_requests rr JOIN student_profiles sp ON sp.id = rr.student_id ORDER BY rr.created_at DESC LIMIT 150')).rows;
      case 'publication_history':
        return (await query('SELECT rp.*, ay.name AS academic_year_name FROM result_publications rp LEFT JOIN academic_years ay ON ay.id = rp.academic_year_id ORDER BY rp.published_at DESC')).rows;
      case 'audit_history':
        return (await query('SELECT * FROM examination_audit_logs ORDER BY created_at DESC LIMIT 150')).rows;
      case 'branch_performance':
        return (
          await query(
            `SELECT b.code AS branch_code, COUNT(ser.id)::int AS students,
                    COUNT(*) FILTER (WHERE ser.result_status = 'PASS')::int AS passed,
                    COUNT(*) FILTER (WHERE ser.result_status = 'FAIL')::int AS failed,
                    ROUND(COALESCE(AVG(ser.percentage), 0), 1) AS avg_pct
             FROM branches b LEFT JOIN student_exam_results ser ON ser.branch_id = b.id AND ($1::int IS NULL OR ser.examination_id = $1)
             WHERE b.is_deleted = FALSE GROUP BY b.id ORDER BY b.display_order ASC`,
            [exId]
          )
        ).rows;
      case 'backlog_analysis':
        return this.listBacklogs({ examinationId: exId, branchId: bId });
      case 'supplementary_results':
        return this.listSupplementaryRegistrations({ examinationId: exId });
      case 'faculty_submission_status':
        return (
          await query(
            `SELECT e.title AS exam_title, sub.code AS subject_code, sub.name AS subject_name,
                    TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                    COALESCE(ats.status, 'not_started') AS submission_status,
                    (SELECT COUNT(*)::int FROM student_marks sm WHERE sm.assessment_session_id = ats.id) AS marks_entered
             FROM examination_subjects es
             JOIN examinations e ON e.id = es.examination_id
             JOIN subjects sub ON sub.id = es.subject_id
             LEFT JOIN faculty_profiles fp ON fp.id = es.faculty_id
             LEFT JOIN assessment_sessions ats ON ats.examination_subject_id = es.id
             WHERE ($1::int IS NULL OR es.examination_id = $1)
             ORDER BY e.id DESC, sub.name ASC LIMIT 250`,
            [exId]
          )
        ).rows;
      case 'pending_verification':
        return (await query("SELECT ats.id, e.title AS exam_title, sub.name AS subject_name, ats.status, ats.updated_at FROM assessment_sessions ats JOIN examinations e ON e.id = ats.examination_id LEFT JOIN subjects sub ON sub.id = ats.subject_id WHERE ats.status = 'submitted' AND ($1::int IS NULL OR ats.examination_id = $1)", [exId])).rows;
      case 'pending_approval':
        return (await query("SELECT ats.id, e.title AS exam_title, sub.name AS subject_name, ats.status, ats.verified_at FROM assessment_sessions ats JOIN examinations e ON e.id = ats.examination_id LEFT JOIN subjects sub ON sub.id = ats.subject_id WHERE ats.status = 'verified' AND ($1::int IS NULL OR ats.examination_id = $1)", [exId])).rows;
      case 'grade_distribution':
        return (await query("SELECT COALESCE(grade, 'N/A') AS grade, COUNT(*)::int AS student_count FROM student_exam_results WHERE ($1::int IS NULL OR examination_id = $1) GROUP BY 1 ORDER BY student_count DESC", [exId])).rows;
      case 'semester_performance':
        return (
          await query(
            `SELECT y.name AS semester_or_year, COUNT(ser.id)::int AS students,
                    COUNT(*) FILTER (WHERE ser.result_status = 'PASS')::int AS passed,
                    ROUND(COALESCE(AVG(ser.percentage), 0), 1) AS avg_pct,
                    ROUND(COALESCE(AVG(ser.gpa), 0), 2) AS avg_gpa
             FROM years y LEFT JOIN student_exam_results ser ON ser.year_id = y.id AND ($1::int IS NULL OR ser.examination_id = $1)
             GROUP BY y.id, y.name ORDER BY y.id ASC`,
            [exId]
          )
        ).rows;
      default:
        return (
          await query(
            `SELECT sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                    b.code AS branch_code, s.code AS section_code, ser.total_marks, ser.maximum_marks,
                    ser.percentage, ser.grade, ser.result_status, ser.rank_college
             FROM student_exam_results ser
             JOIN student_profiles sp ON sp.id = ser.student_id
             LEFT JOIN branches b ON b.id = ser.branch_id
             LEFT JOIN sections s ON s.id = ser.section_id
             WHERE ($1::int IS NULL OR ser.examination_id = $1)
               AND ($2::int IS NULL OR ser.branch_id = $2)
             ORDER BY ser.percentage DESC LIMIT 250`,
            [exId, bId]
          )
        ).rows;
    }
  },

  // ------------------ 7. Backlogs & Supplementary Examinations ------------------
  async listBacklogs({ examinationId = null, branchId = null, studentId = null } = {}) {
    const rows = (
      await query(
        `SELECT ser.id AS result_id, ser.examination_id, e.title AS exam_title, ser.student_id,
                sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                b.code AS branch_code, s.code AS section_code, ser.subject_breakdown_json
         FROM student_exam_results ser
         JOIN examinations e ON e.id = ser.examination_id
         JOIN student_profiles sp ON sp.id = ser.student_id
         LEFT JOIN branches b ON b.id = ser.branch_id
         LEFT JOIN sections s ON s.id = ser.section_id
         WHERE ser.subjects_failed > 0
           AND ($1::int IS NULL OR ser.examination_id = $1)
           AND ($2::int IS NULL OR ser.branch_id = $2)
           AND ($3::uuid IS NULL OR ser.student_id = $3)
         ORDER BY ser.calculated_at DESC LIMIT 200`,
        [examinationId ? Number(examinationId) : null, branchId ? Number(branchId) : null, studentId || null]
      )
    ).rows;

    const backlogs = [];
    for (const r of rows) {
      const failedSubs = (r.subject_breakdown_json || []).filter((sb) => sb.status === 'FAIL' || sb.status === 'ABSENT');
      for (const fs of failedSubs) {
        backlogs.push({
          result_id: r.result_id,
          examination_id: r.examination_id,
          exam_title: r.exam_title,
          student_id: r.student_id,
          admission_number: r.admission_number,
          student_name: r.student_name,
          branch_code: r.branch_code,
          section_code: r.section_code,
          examination_subject_id: fs.examinationSubjectId,
          subject_code: fs.subjectCode,
          subject_name: fs.subjectName,
          obtained_marks: fs.obtainedMarks,
          max_marks: fs.maxMarks,
          passing_marks: fs.passingMarks,
          status: fs.status,
        });
      }
    }
    return backlogs;
  },

  async listSupplementaryRegistrations({ examinationId = null } = {}) {
    return (
      await query(
        `SELECT sr.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                oe.title AS original_exam_title, se.title AS supplementary_exam_title,
                sub.code AS subject_code, sub.name AS subject_name
         FROM supplementary_registrations sr
         JOIN student_profiles sp ON sp.id = sr.student_id
         LEFT JOIN examinations oe ON oe.id = sr.original_examination_id
         LEFT JOIN examinations se ON se.id = sr.supplementary_examination_id
         LEFT JOIN subjects sub ON sub.id = sr.subject_id
         WHERE ($1::int IS NULL OR sr.original_examination_id = $1 OR sr.supplementary_examination_id = $1)
         ORDER BY sr.created_at DESC LIMIT 200`,
        [examinationId ? Number(examinationId) : null]
      )
    ).rows;
  },

  async registerSupplementary(payload, actor) {
    const attemptRow = (
      await query(
        `SELECT COALESCE(MAX(attempt_number), 0)::int AS max_att
         FROM supplementary_registrations WHERE student_id = $1 AND subject_id IS NOT DISTINCT FROM $2`,
        [payload.studentId, payload.subjectId || null]
      )
    ).rows[0];
    const row = (
      await query(
        `INSERT INTO supplementary_registrations (
           original_examination_id, supplementary_examination_id, subject_id, student_id,
           attempt_number, previous_marks, fee_amount, registration_status, remarks, registered_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,'REGISTERED',$8,$9) RETURNING *`,
        [
          payload.originalExaminationId,
          payload.supplementaryExaminationId || null,
          payload.subjectId || null,
          payload.studentId,
          (attemptRow?.max_att || 0) + 1,
          payload.previousMarks ?? null,
          Number(payload.feeAmount || 0),
          payload.remarks || null,
          actor?.id || null,
        ]
      )
    ).rows[0];
    await query(
      `INSERT INTO examination_audit_logs (examination_id, actor_id, actor_role, action, entity_type, entity_id, details_json)
       VALUES ($1,$2,$3,'SUPPLEMENTARY_REGISTERED','supplementary_registrations',$4,$5)`,
      [payload.originalExaminationId, actor?.id || null, actor?.role || 'principal', row.id, JSON.stringify(row)]
    );
    invalidateExamCaches();
    return row;
  },

  async listNotifications({ examinationId = null } = {}) {
    return (
      await query(
        `SELECT en.*, e.title AS exam_title
         FROM examination_notifications en
         LEFT JOIN examinations e ON e.id = en.examination_id
         WHERE ($1::int IS NULL OR en.examination_id = $1)
         ORDER BY en.created_at DESC LIMIT 200`,
        [examinationId ? Number(examinationId) : null]
      )
    ).rows;
  },
};
