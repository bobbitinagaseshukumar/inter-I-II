import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import {
  invalidateSectionCaches,
  resolveAcademicYear,
  ensureSectionExists,
  getSectionActiveStudentCount,
  generateNextRollNumberTx,
  formatRollNumber,
} from './sectionHelpers.js';

export const SectionAllocationService = {
  async getSectionStudents(sectionId, { search = '', page = 1, limit = 50, includeHistory = false } = {}) {
    const sec = await ensureSectionExists(null, sectionId);
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
    const offset = (safePage - 1) * safeLimit;

    const params = [sec.id];
    const where = ['se.section_id = $1'];
    if (!includeHistory) {
      where.push("LOWER(COALESCE(se.status, 'active')) = 'active'");
    }
    if (search) {
      params.push(`%${search.trim()}%`);
      where.push(
        `(sp.first_name ILIKE $${params.length} OR sp.last_name ILIKE $${params.length} OR sp.admission_number ILIKE $${params.length} OR COALESCE(se.roll_number, '') ILIKE $${params.length})`
      );
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const [cntRes, rowsRes] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS total
         FROM student_enrollments se
         JOIN student_profiles sp ON sp.id = se.student_id
         ${whereSql}`,
        params
      ),
      query(
        `SELECT se.id AS enrollment_id, se.student_id, se.academic_year_id, se.branch_id, se.section_id,
                se.roll_number, se.enrollment_date, se.status AS allocation_status, se.remarks, se.created_at,
                sp.admission_number, sp.first_name, sp.last_name, sp.gender, sp.primary_phone,
                sp.profile_photo_url, sp.status AS student_status, sp.college_email
         FROM student_enrollments se
         JOIN student_profiles sp ON sp.id = se.student_id
         ${whereSql}
         ORDER BY se.status = 'active' DESC, se.roll_number ASC NULLS LAST, sp.first_name ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, safeLimit, offset]
      ),
    ]);

    return {
      section: sec,
      students: rowsRes.rows,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: cntRes.rows[0]?.total || 0,
        totalPages: Math.max(1, Math.ceil((cntRes.rows[0]?.total || 0) / safeLimit)),
      },
    };
  },

  /**
   * Lists genuinely admitted/enrolled students not yet actively assigned to a section for the chosen year.
   * Deliberately excludes pending admission applications (submitted / under_review / rejected).
   */
  async getUnallocatedStudents({ academicYearId = null, branchId = null, studyLevel = null, gender = '', search = '', page = 1, limit = 50 } = {}) {
    const year = await resolveAcademicYear(null, academicYearId);
    const yearId = year?.id || null;
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
    const offset = (safePage - 1) * safeLimit;

    const params = [yearId];
    const extraFilters = [];
    if (branchId) {
      params.push(Number(branchId));
      extraFilters.push(`AND COALESCE(se.branch_id, aa.allocated_branch_id, aa.target_branch_id) = $${params.length}`);
    }
    if (studyLevel) {
      params.push(Number(studyLevel));
      extraFilters.push(`AND COALESCE(se.year_id, aa.target_year_id, 1) = $${params.length}`);
    }
    if (gender) {
      params.push(gender.trim().toLowerCase());
      extraFilters.push(`AND LOWER(COALESCE(sp.gender, '')) = $${params.length}`);
    }
    if (search) {
      params.push(`%${search.trim()}%`);
      extraFilters.push(
        `AND (sp.first_name ILIKE $${params.length} OR sp.last_name ILIKE $${params.length} OR sp.admission_number ILIKE $${params.length})`
      );
    }

    const baseCte = `
      WITH unallocated AS (
        SELECT
          sp.id AS student_id,
          sp.admission_number,
          sp.first_name,
          sp.last_name,
          sp.gender,
          sp.profile_photo_url,
          sp.primary_phone,
          sp.status AS student_status,
          sp.admission_date,
          se.id AS enrollment_id,
          se.academic_year_id,
          COALESCE(se.branch_id, aa.allocated_branch_id, aa.target_branch_id) AS branch_id,
          COALESCE(se.year_id, aa.target_year_id, 1) AS study_level,
          CASE WHEN aa.id IS NOT NULL THEN aa.status ELSE 'ENROLLED' END AS admission_status
        FROM student_profiles sp
        LEFT JOIN student_enrollments se
          ON se.student_id = sp.id
          AND ($1::int IS NULL OR se.academic_year_id = $1)
          AND LOWER(COALESCE(se.status,'active')) = 'active'
        LEFT JOIN LATERAL (
          SELECT id, status, target_branch_id, allocated_branch_id, target_year_id
          FROM admission_applications
          WHERE enrolled_student_id = sp.id AND LOWER(COALESCE(status,'')) = 'enrolled'
          ORDER BY created_at DESC LIMIT 1
        ) aa ON TRUE
        WHERE LOWER(COALESCE(sp.status,'active')) = 'active'
          AND se.section_id IS NULL
          AND (se.id IS NOT NULL OR aa.id IS NOT NULL OR sp.admission_date IS NOT NULL)
          ${extraFilters.join(' ')}
      )
    `;

    const [cntRes, rowsRes] = await Promise.all([
      query(`${baseCte} SELECT COUNT(*)::int AS total FROM unallocated`, params),
      query(
        `${baseCte}
         SELECT u.*, b.code AS branch_code, b.name AS branch_name, y.name AS study_year_name,
                ay.name AS academic_year_name
         FROM unallocated u
         LEFT JOIN branches b ON b.id = u.branch_id
         LEFT JOIN years y ON y.id = u.study_level
         LEFT JOIN academic_years ay ON ay.id = COALESCE(u.academic_year_id, $1)
         ORDER BY u.admission_date DESC NULLS LAST, u.first_name ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, safeLimit, offset]
      ),
    ]);

    return {
      academicYear: year,
      students: rowsRes.rows,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: cntRes.rows[0]?.total || 0,
        totalPages: Math.max(1, Math.ceil((cntRes.rows[0]?.total || 0) / safeLimit)),
      },
    };
  },

  async allocateSingleStudent(sectionId, payload, actor) {
    return withTransaction(async (client) => {
      const sec = await ensureSectionExists(client, sectionId, { allowArchived: false });
      if (!sec.is_active || String(sec.status).toUpperCase() !== 'ACTIVE') {
        throw ApiError.badRequest(`Section "${sec.code}" is not ACTIVE and cannot receive new student allocations`, 'SECTION_INACTIVE');
      }

      const yearId = Number(sec.academic_year_id);
      const maxCap = Number(sec.maximum_capacity ?? sec.max_capacity ?? 60);
      const currentCnt = await getSectionActiveStudentCount(client, sec.id, yearId);
      if (currentCnt >= maxCap) {
        throw ApiError.conflict(`Section "${sec.code}" is at full capacity (${currentCnt}/${maxCap}). Increase capacity or pick another section.`, 'SECTION_CAPACITY_FULL');
      }

      const stuRes = await client.query('SELECT * FROM student_profiles WHERE id = $1', [payload.studentId]);
      if (!stuRes.rows.length) throw ApiError.notFound('Student profile not found', 'STUDENT_NOT_FOUND');
      const stu = stuRes.rows[0];
      if (String(stu.status).toLowerCase() !== 'active') {
        throw ApiError.badRequest(`Student "${stu.first_name}" status is "${stu.status}" and is not eligible for active section allocation`, 'STUDENT_NOT_ACTIVE');
      }

      // Check existing active enrollment in same academic year
      const curEnrRes = await client.query(
        `SELECT * FROM student_enrollments
         WHERE student_id = $1 AND academic_year_id = $2 AND LOWER(COALESCE(status,'active')) = 'active'`,
        [stu.id, yearId]
      );
      if (curEnrRes.rows.length) {
        const existingEnr = curEnrRes.rows[0];
        if (existingEnr.section_id) {
          throw ApiError.conflict(
            `Student "${stu.first_name} ${stu.last_name}" already has an active section allocation in this academic year. Use Student Transfer instead.`,
            'DUPLICATE_ACTIVE_ALLOCATION'
          );
        }
        if (existingEnr.branch_id && Number(existingEnr.branch_id) !== Number(sec.branch_id)) {
          throw ApiError.badRequest(
            `Student is enrolled in branch #${existingEnr.branch_id}, which does not match section branch "${sec.branch_code}"`,
            'BRANCH_MISMATCH'
          );
        }
      }

      let assignedRoll = payload.rollNumber ? payload.rollNumber.trim() : null;
      if (assignedRoll) {
        const rollDup = await client.query(
          `SELECT 1 FROM student_enrollments
           WHERE academic_year_id = $1 AND branch_id = $2 AND section_id = $3
             AND roll_number = $4 AND LOWER(COALESCE(status,'active')) = 'active'`,
          [yearId, sec.branch_id, sec.id, assignedRoll]
        );
        if (rollDup.rows.length) {
          throw ApiError.conflict(`Roll number "${assignedRoll}" is already assigned inside "${sec.code}"`, 'DUPLICATE_ROLL_NUMBER');
        }
      } else if (payload.autoGenerateRoll !== false) {
        assignedRoll = await generateNextRollNumberTx(client, { section: sec, academicYearId: yearId });
      }

      let enrRow;
      if (curEnrRes.rows.length) {
        const upd = await client.query(
          `UPDATE student_enrollments
           SET branch_id = $2, section_id = $3, year_id = $4, roll_number = COALESCE($5, roll_number),
               allocated_by = $6, remarks = $7, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [curEnrRes.rows[0].id, sec.branch_id, sec.id, sec.year_id || 1, assignedRoll, actor?.id || null, payload.remarks || 'Allocated via Section Management']
        );
        enrRow = upd.rows[0];
      } else {
        const ins = await client.query(
          `INSERT INTO student_enrollments (
             institution_id, student_id, academic_year_id, year_id, branch_id, section_id,
             roll_number, enrollment_date, status, allocated_by, remarks
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),'active',$9,$10)
           RETURNING *`,
          [
            sec.institution_id || 1,
            stu.id,
            yearId,
            sec.year_id || 1,
            sec.branch_id,
            sec.id,
            assignedRoll,
            payload.enrollmentDate || null,
            actor?.id || null,
            payload.remarks || 'Allocated via Section Management',
          ]
        );
        enrRow = ins.rows[0];
      }

      if (assignedRoll) {
        await client.query(
          `INSERT INTO section_roll_number_history (
             student_id, academic_year_id, branch_id, section_id, previous_roll_number, new_roll_number, reason, changed_by
           ) VALUES ($1,$2,$3,$4,NULL,$5,'Initial allocation roll assignment',$6)`,
          [stu.id, yearId, sec.branch_id, sec.id, assignedRoll, actor?.id || null]
        );
      }

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'SECTION_STUDENT_ALLOCATED',
        module: 'sections',
        entityType: 'STUDENT_ALLOCATION',
        entityId: sec.id,
        newValues: { studentId: stu.id, sectionId: sec.id, rollNumber: assignedRoll },
        reason: payload.remarks || 'Student allocated to section',
        client,
      });

      invalidateSectionCaches();
      return enrRow;
    });
  },

  async bulkAllocateStudents(sectionId, payload, actor) {
    const sec = await ensureSectionExists(null, sectionId, { allowArchived: false });
    if (!sec.is_active || String(sec.status).toUpperCase() !== 'ACTIVE') {
      throw ApiError.badRequest('Inactive/archived section cannot receive bulk allocations');
    }

    const allocated = [];
    const errors = [];

    for (const studentId of payload.studentIds) {
      try {
        const enr = await this.allocateSingleStudent(
          sectionId,
          { studentId, autoGenerateRoll: payload.autoGenerateRoll, remarks: payload.remarks || 'Bulk allocation' },
          actor
        );
        allocated.push(enr);
      } catch (err) {
        errors.push({ studentId, message: err.message, code: err.code || 'ALLOCATION_ERROR' });
      }
    }

    if (allocated.length === 0 && errors.length > 0) {
      throw ApiError.conflict(errors[0].message, errors[0].code, { allocatedCount: 0, errors });
    }

    return { allocatedCount: allocated.length, failedCount: errors.length, allocated, errors };
  },

  // ------------------ Student Transfer Management ------------------
  async listTransfers({ academicYearId = null, status = '' } = {}) {
    const params = [];
    const where = ['1=1'];
    if (academicYearId) {
      params.push(Number(academicYearId));
      where.push(`str.current_academic_year_id = $${params.length}`);
    }
    if (status && status !== 'ALL') {
      params.push(status.toLowerCase());
      where.push(`LOWER(COALESCE(str.status,'pending')) = $${params.length}`);
    }

    const res = await query(
      `SELECT str.*,
              sp.admission_number, sp.first_name, sp.last_name,
              ay.name AS academic_year_name,
              cb.code AS current_branch_code, cb.name AS current_branch_name,
              cs.name AS current_section_name, cs.code AS current_section_code,
              tb.code AS target_branch_code, tb.name AS target_branch_name,
              ts.name AS target_section_name, ts.code AS target_section_code
       FROM student_transfer_requests str
       JOIN student_profiles sp ON sp.id = str.student_id
       LEFT JOIN academic_years ay ON ay.id = str.current_academic_year_id
       LEFT JOIN branches cb ON cb.id = str.current_branch_id
       LEFT JOIN sections cs ON cs.id = str.current_section_id
       LEFT JOIN branches tb ON tb.id = str.target_branch_id
       LEFT JOIN sections ts ON ts.id = str.target_section_id
       WHERE ${where.join(' AND ')}
       ORDER BY str.created_at DESC LIMIT 100`,
      params
    );
    return res.rows;
  },

  async createTransfer(payload, actor) {
    return withTransaction(async (client) => {
      const targetSec = await ensureSectionExists(client, payload.targetSectionId, { allowArchived: false });
      if (!targetSec.is_active || String(targetSec.status).toUpperCase() !== 'ACTIVE') {
        throw ApiError.badRequest('Target section must be active');
      }
      if (Number(targetSec.branch_id) !== Number(payload.targetBranchId)) {
        throw ApiError.badRequest('Target section does not belong to the chosen target branch');
      }

      const year = await resolveAcademicYear(client, payload.academicYearId || targetSec.academic_year_id);
      const yearId = Number(year.id);
      if (Number(targetSec.academic_year_id) !== yearId) {
        throw ApiError.badRequest('Target section belongs to a different academic year');
      }

      const curEnrRes = await client.query(
        `SELECT * FROM student_enrollments
         WHERE student_id = $1 AND academic_year_id = $2 AND LOWER(COALESCE(status,'active')) = 'active'`,
        [payload.studentId, yearId]
      );
      if (!curEnrRes.rows.length) {
        throw ApiError.notFound('Student has no active section enrollment in this academic year');
      }
      const curEnr = curEnrRes.rows[0];
      if (Number(curEnr.section_id) === Number(targetSec.id)) {
        throw ApiError.badRequest('Target section cannot be the same as the student current section');
      }

      const targetMax = Number(targetSec.maximum_capacity ?? targetSec.max_capacity ?? 60);
      const targetCur = await getSectionActiveStudentCount(client, targetSec.id, yearId);
      if (targetCur >= targetMax) {
        throw ApiError.conflict(`Target section "${targetSec.code}" is at full capacity (${targetCur}/${targetMax})`, 'TARGET_SECTION_FULL');
      }

      const transferType = Number(curEnr.branch_id) === Number(targetSec.branch_id) ? 'SECTION_CHANGE' : 'BRANCH_CHANGE';
      const settings = (await client.query('SELECT * FROM section_settings ORDER BY id ASC LIMIT 1')).rows[0];
      const executeNow = Boolean(payload.autoApprove || settings?.require_transfer_approval === false);

      const reqIns = await client.query(
        `INSERT INTO student_transfer_requests (
           student_id, transfer_type, current_academic_year_id,
           current_branch_id, current_year_id, current_section_id,
           target_branch_id, target_year_id, target_section_id,
           previous_roll_number, new_roll_number, reason, status, requested_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
        [
          payload.studentId,
          transferType,
          yearId,
          curEnr.branch_id,
          curEnr.year_id || 1,
          curEnr.section_id,
          targetSec.branch_id,
          payload.targetYearId || targetSec.year_id || curEnr.year_id || 1,
          targetSec.id,
          curEnr.roll_number || null,
          payload.newRollNumber || null,
          payload.reason,
          executeNow ? 'approved' : 'pending',
          actor?.id || null,
        ]
      );
      const request = reqIns.rows[0];

      if (executeNow) {
        return this._executeApprovedTransferTx(client, {
          request,
          curEnr,
          targetSec,
          preserveRoll: Boolean(payload.preserveRoll ?? settings?.preserve_roll_on_transfer),
          actor,
        });
      }

      invalidateSectionCaches();
      return { request, executed: false };
    });
  },

  async approveTransfer(transferId, { remarks = '', preserveRoll = false } = {}, actor) {
    return withTransaction(async (client) => {
      const reqRes = await client.query('SELECT * FROM student_transfer_requests WHERE id = $1 FOR UPDATE', [Number(transferId)]);
      if (!reqRes.rows.length) throw ApiError.notFound('Transfer request not found');
      const request = reqRes.rows[0];
      if (String(request.status).toLowerCase() !== 'pending') {
        throw ApiError.badRequest(`Transfer request is already "${request.status}"`);
      }

      const targetSec = await ensureSectionExists(client, request.target_section_id, { allowArchived: false });
      const curEnrRes = await client.query(
        `SELECT * FROM student_enrollments
         WHERE student_id = $1 AND academic_year_id = $2 AND LOWER(COALESCE(status,'active')) = 'active'`,
        [request.student_id, request.current_academic_year_id]
      );
      if (!curEnrRes.rows.length) throw ApiError.conflict('Student active enrollment no longer exists');

      const targetMax = Number(targetSec.maximum_capacity ?? targetSec.max_capacity ?? 60);
      const targetCur = await getSectionActiveStudentCount(client, targetSec.id, request.current_academic_year_id);
      if (targetCur >= targetMax) {
        throw ApiError.conflict(`Target section "${targetSec.code}" is full (${targetCur}/${targetMax})`);
      }

      await client.query(
        `UPDATE student_transfer_requests SET status = 'approved', reviewed_by = $2, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $3 WHERE id = $1`,
        [request.id, actor?.id || null, remarks || 'Approved']
      );

      return this._executeApprovedTransferTx(client, {
        request,
        curEnr: curEnrRes.rows[0],
        targetSec,
        preserveRoll,
        actor,
      });
    });
  },

  async rejectTransfer(transferId, { remarks = 'Rejected by Chairman' } = {}, actor) {
    const res = await query(
      `UPDATE student_transfer_requests
       SET status = 'rejected', reviewed_by = $2, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $3
       WHERE id = $1 AND LOWER(status) = 'pending' RETURNING *`,
      [Number(transferId), actor?.id || null, remarks]
    );
    if (!res.rows.length) throw ApiError.notFound('Pending transfer request not found');
    invalidateSectionCaches();
    return res.rows[0];
  },

  async _executeApprovedTransferTx(client, { request, curEnr, targetSec, preserveRoll = false, actor }) {
    const yearId = Number(request.current_academic_year_id);

    // 1. Mark previous allocation as transferred — NEVER delete historical allocation or historical attendance/marks
    await client.query(
      `UPDATE student_enrollments
       SET status = 'transferred', ended_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [curEnr.id]
    );

    // 2. Determine destination roll number cleanly
    let nextRoll = request.new_roll_number || null;
    if (!nextRoll) {
      if (preserveRoll && curEnr.roll_number && Number(curEnr.branch_id) === Number(targetSec.branch_id)) {
        const collision = await client.query(
          `SELECT 1 FROM student_enrollments WHERE academic_year_id = $1 AND branch_id = $2 AND section_id = $3 AND roll_number = $4 AND LOWER(status)='active'`,
          [yearId, targetSec.branch_id, targetSec.id, curEnr.roll_number]
        );
        if (!collision.rows.length) nextRoll = curEnr.roll_number;
      }
      if (!nextRoll) {
        nextRoll = await generateNextRollNumberTx(client, { section: targetSec, academicYearId: yearId });
      }
    }

    // 3. Create new active enrollment in destination section
    const newEnrRes = await client.query(
      `INSERT INTO student_enrollments (
         institution_id, student_id, academic_year_id, year_id, branch_id, section_id,
         roll_number, enrollment_date, status, allocated_by, remarks
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_DATE,'active',$8,$9)
       RETURNING *`,
      [
        targetSec.institution_id || 1,
        request.student_id,
        yearId,
        targetSec.year_id || curEnr.year_id || 1,
        targetSec.branch_id,
        targetSec.id,
        nextRoll,
        actor?.id || null,
        `Transferred from section #${curEnr.section_id}: ${request.reason}`,
      ]
    );

    // 4. Write permanent transfer history & roll history
    await client.query(
      `INSERT INTO student_transfer_history (
         transfer_request_id, student_id, transfer_type, from_branch_id, to_branch_id,
         from_section_id, to_section_id, effective_date, approved_by,
         academic_year_id, previous_roll_number, new_roll_number, transfer_reason, requested_by, approval_status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_DATE,$8,$9,$10,$11,$12,$13,'APPROVED')`,
      [
        request.id,
        request.student_id,
        request.transfer_type,
        curEnr.branch_id,
        targetSec.branch_id,
        curEnr.section_id,
        targetSec.id,
        actor?.id || null,
        yearId,
        curEnr.roll_number || null,
        nextRoll,
        request.reason,
        request.requested_by || actor?.id || null,
      ]
    );

    if (nextRoll && nextRoll !== curEnr.roll_number) {
      await client.query(
        `INSERT INTO section_roll_number_history (
           student_id, academic_year_id, branch_id, section_id, previous_roll_number, new_roll_number, reason, changed_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [request.student_id, yearId, targetSec.branch_id, targetSec.id, curEnr.roll_number || null, nextRoll, `Section transfer: ${request.reason}`, actor?.id || null]
      );
    }

    await AuditRepository.record({
      userId: actor?.id,
      actorName: actor?.name || actor?.email,
      actorRole: actor?.role,
      action: 'SECTION_STUDENT_TRANSFERRED',
      module: 'sections',
      entityType: 'STUDENT_TRANSFER',
      entityId: request.id,
      previousValues: { sectionId: curEnr.section_id, branchId: curEnr.branch_id, rollNumber: curEnr.roll_number },
      newValues: { sectionId: targetSec.id, branchId: targetSec.branch_id, rollNumber: nextRoll },
      reason: request.reason,
      client,
    });

    invalidateSectionCaches();
    return { request, newEnrollment: newEnrRes.rows[0], executed: true };
  },

  // ------------------ Roll Number Management ------------------
  async getRollSettings(sectionId) {
    const sec = await ensureSectionExists(null, sectionId);
    const seqRes = await query(
      'SELECT * FROM section_roll_number_sequences WHERE section_id = $1 AND academic_year_id = $2',
      [sec.id, sec.academic_year_id]
    );
    const defaultPrefix = `${sec.branch_code || 'SEC'}-${String(sec.name).replace(/\s+/g, '')}`;
    const settings = seqRes.rows[0] || {
      section_id: sec.id,
      academic_year_id: sec.academic_year_id,
      prefix: defaultPrefix,
      suffix: '',
      separator: '-',
      start_number: 1,
      next_number: 1,
      number_padding: 3,
      auto_generate_on_allocation: true,
      allow_manual_override: true,
    };

    const previewSamples = [1, 2, 3].map((offset) =>
      formatRollNumber({
        prefix: settings.prefix,
        separator: settings.separator,
        number: Number(settings.next_number || settings.start_number || 1) + offset - 1,
        padding: settings.number_padding,
        suffix: settings.suffix,
      })
    );

    const histRes = await query(
      `SELECT rnh.*, sp.first_name, sp.last_name, sp.admission_number
       FROM section_roll_number_history rnh
       JOIN student_profiles sp ON sp.id = rnh.student_id
       WHERE rnh.section_id = $1
       ORDER BY rnh.changed_at DESC LIMIT 30`,
      [sec.id]
    );

    return { section: sec, settings, previewSamples, history: histRes.rows };
  },

  async updateRollSettings(sectionId, payload, actor) {
    const sec = await ensureSectionExists(null, sectionId, { allowArchived: false });
    const res = await query(
      `INSERT INTO section_roll_number_sequences (
         institution_id, academic_year_id, branch_id, section_id,
         prefix, suffix, separator, start_number, next_number, number_padding,
         auto_generate_on_allocation, allow_manual_override
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (section_id, academic_year_id) DO UPDATE SET
         prefix = EXCLUDED.prefix,
         suffix = EXCLUDED.suffix,
         separator = EXCLUDED.separator,
         start_number = EXCLUDED.start_number,
         next_number = COALESCE(EXCLUDED.next_number, GREATEST(section_roll_number_sequences.next_number, EXCLUDED.start_number)),
         number_padding = EXCLUDED.number_padding,
         auto_generate_on_allocation = EXCLUDED.auto_generate_on_allocation,
         allow_manual_override = EXCLUDED.allow_manual_override
       RETURNING *`,
      [
        sec.institution_id || 1,
        sec.academic_year_id,
        sec.branch_id,
        sec.id,
        payload.prefix,
        payload.suffix || '',
        payload.separator || '-',
        Number(payload.startNumber || 1),
        Number(payload.nextNumber || payload.startNumber || 1),
        Number(payload.numberPadding || 3),
        Boolean(payload.autoGenerateOnAllocation),
        Boolean(payload.allowManualOverride),
      ]
    );
    await AuditRepository.record({
      userId: actor?.id,
      actorName: actor?.name || actor?.email,
      actorRole: actor?.role,
      action: 'SECTION_ROLL_SETTINGS_UPDATED',
      module: 'sections',
      entityType: 'ROLL_SEQUENCE',
      entityId: sec.id,
      newValues: res.rows[0],
    });
    return res.rows[0];
  },

  async bulkGenerateMissingRollNumbers(sectionId, actor) {
    return withTransaction(async (client) => {
      const sec = await ensureSectionExists(client, sectionId, { allowArchived: false });
      const missingRes = await client.query(
        `SELECT se.id, se.student_id
         FROM student_enrollments se
         JOIN student_profiles sp ON sp.id = se.student_id
         WHERE se.section_id = $1 AND LOWER(COALESCE(se.status,'active')) = 'active'
           AND (se.roll_number IS NULL OR TRIM(se.roll_number) = '')
         ORDER BY sp.first_name ASC, sp.last_name ASC`,
        [sec.id]
      );

      const assigned = [];
      for (const row of missingRes.rows) {
        const nextRoll = await generateNextRollNumberTx(client, { section: sec, academicYearId: sec.academic_year_id });
        await client.query('UPDATE student_enrollments SET roll_number = $2 WHERE id = $1', [row.id, nextRoll]);
        await client.query(
          `INSERT INTO section_roll_number_history (student_id, academic_year_id, branch_id, section_id, new_roll_number, reason, changed_by)
           VALUES ($1,$2,$3,$4,$5,'Bulk roll number generation',$6)`,
          [row.student_id, sec.academic_year_id, sec.branch_id, sec.id, nextRoll, actor?.id || null]
        );
        assigned.push({ studentId: row.student_id, rollNumber: nextRoll });
      }
      invalidateSectionCaches();
      return { generatedCount: assigned.length, assigned };
    });
  },

  async assignManualRollNumber(sectionId, payload, actor) {
    return withTransaction(async (client) => {
      const sec = await ensureSectionExists(client, sectionId, { allowArchived: false });
      const enrRes = await client.query(
        `SELECT * FROM student_enrollments WHERE section_id = $1 AND student_id = $2 AND LOWER(COALESCE(status,'active')) = 'active'`,
        [sec.id, payload.studentId]
      );
      if (!enrRes.rows.length) throw ApiError.notFound('Active student enrollment not found in this section');
      const enr = enrRes.rows[0];

      const cleanRoll = payload.rollNumber.trim();
      const dup = await client.query(
        `SELECT id FROM student_enrollments
         WHERE academic_year_id = $1 AND branch_id = $2 AND section_id = $3
           AND roll_number = $4 AND LOWER(COALESCE(status,'active')) = 'active' AND id <> $5`,
        [sec.academic_year_id, sec.branch_id, sec.id, cleanRoll, enr.id]
      );
      if (dup.rows.length) {
        throw ApiError.conflict(`Roll number "${cleanRoll}" already exists in section "${sec.code}"`, 'DUPLICATE_ROLL_NUMBER');
      }

      await client.query('UPDATE student_enrollments SET roll_number = $2 WHERE id = $1', [enr.id, cleanRoll]);
      await client.query(
        `INSERT INTO section_roll_number_history (student_id, academic_year_id, branch_id, section_id, previous_roll_number, new_roll_number, reason, changed_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [payload.studentId, sec.academic_year_id, sec.branch_id, sec.id, enr.roll_number || null, cleanRoll, payload.reason || 'Manual roll assignment', actor?.id || null]
      );

      invalidateSectionCaches();
      return { enrollmentId: enr.id, previousRoll: enr.roll_number, newRoll: cleanRoll };
    });
  },
};
