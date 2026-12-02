import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { env } from '../../config/env.js';
import { AuditRepository } from '../../repositories/index.js';
import { generateNextRollNumberTx } from '../section/sectionHelpers.js';
import { sendTransactionalEmail } from '../email.service.js';
import { AdmissionLifecycleService } from './admissionLifecycle.service.js';
import { invalidateAdmissionCaches } from './admissionCampaign.service.js';

export async function generateNextAdmissionNumberTx(client, { academicYearId }) {
  const ay = (await client.query('SELECT id, name, code, start_date FROM academic_years WHERE id = $1', [academicYearId])).rows[0];
  if (!ay) throw ApiError.notFound('Academic year not found');

  await client.query(
    `INSERT INTO admission_number_sequences (institution_id, academic_year_id, prefix, next_number, number_padding)
     VALUES (1, $1, 'ADM', 1, 4)
     ON CONFLICT (institution_id, academic_year_id) DO NOTHING`,
    [academicYearId]
  );

  const seqRes = await client.query(
    'SELECT * FROM admission_number_sequences WHERE institution_id = 1 AND academic_year_id = $1 FOR UPDATE',
    [academicYearId]
  );
  const seq = seqRes.rows[0];
  const yrPart = ay.start_date ? new Date(ay.start_date).getFullYear() : new Date().getFullYear();

  let num = Number(seq.next_number || 1);
  let candidate = '';
  for (let i = 0; i < 50; i++) {
    const padded = String(num).padStart(Number(seq.number_padding || 4), '0');
    candidate = seq.include_year
      ? `${seq.prefix}${seq.separator || '-'}${yrPart}${seq.separator || '-'}${padded}`
      : `${seq.prefix}${seq.separator || '-'}${padded}`;

    const exist = await client.query(
      'SELECT 1 FROM student_profiles WHERE UPPER(TRIM(admission_number)) = UPPER($1) AND is_deleted = FALSE',
      [candidate]
    );
    if (!exist.rows.length) {
      await client.query('UPDATE admission_number_sequences SET next_number = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [
        seq.id,
        num + 1,
      ]);
      return candidate;
    }
    num++;
  }
  throw ApiError.conflict('Unable to allocate unique sequential admission number', 'ADMISSION_NUMBER_EXHAUSTED');
}

export const AdmissionEnrollmentService = {
  /**
   * CONFIRM ADMISSION & ENROLL STUDENT
   * Concurrency-safe, single atomic transaction linking Admissions -> Students -> Parents -> Sections -> Fees -> Audit -> Email.
   */
  async confirmAndEnrollStudent(applicationId, payload = {}, actor = null) {
    const enrolled = await withTransaction(async (client) => {
      // Lock application row so concurrent clicks/requests cannot double-enroll
      const app = (
        await client.query(
          `SELECT aa.*, ay.name AS academic_year_name, ay.start_date AS ay_start_date
           FROM admission_applications aa
           LEFT JOIN academic_years ay ON ay.id = aa.academic_year_id
           WHERE aa.id = $1 FOR UPDATE OF aa`,
          [applicationId]
        )
      ).rows[0];
      if (!app) throw ApiError.notFound('Admission application not found');

      if (String(app.status).toUpperCase() === 'ENROLLED' || app.enrolled_student_id) {
        const existEnr = (await client.query('SELECT * FROM admission_enrollments WHERE application_id = $1 LIMIT 1', [applicationId])).rows[0];
        throw ApiError.conflict(
          `Application ${app.application_number} is already enrolled (${app.enrolled_admission_number || existEnr?.admission_number || 'active'})`,
          'ALREADY_ENROLLED'
        );
      }

      const stUpper = String(app.status || '').toUpperCase();
      if (!['APPROVED', 'OFFER_ACCEPTED', 'OFFER_ISSUED'].includes(stUpper)) {
        throw ApiError.badRequest(
          `Application must be APPROVED before student enrollment (current status: ${app.status})`,
          'APPLICATION_NOT_APPROVED'
        );
      }

      const settings = (await client.query('SELECT * FROM admission_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
      if (settings.require_fee_before_enrollment && !app.application_fee_paid && String(app.payment_status).toUpperCase() !== 'VERIFIED') {
        throw ApiError.badRequest('Verified application/admission fee payment is required prior to enrollment', 'FEE_PAYMENT_REQUIRED');
      }

      // 1. Resolve canonical Academic Year, Branch, Year Level, Section
      const academicYearId = payload.academicYearId || app.academic_year_id;
      const branchId = payload.branchId || app.allocated_branch_id || app.first_preference_branch_id || app.target_branch_id;
      const yearId = payload.yearId || app.target_year_id || 1;
      const sectionId = payload.sectionId || app.allocated_section_id || app.preferred_section_id || null;

      const br = (await client.query('SELECT id, code, name, is_active FROM branches WHERE id = $1 AND is_deleted = FALSE FOR UPDATE', [branchId])).rows[0];
      if (!br || !br.is_active) throw ApiError.badRequest('Target branch is inactive or does not exist', 'INVALID_BRANCH');

      // Check campaign branch capacity & section capacity under row lock
      if (app.campaign_id) {
        const abc = (
          await client.query(
            'SELECT * FROM admission_branch_configurations WHERE campaign_id = $1 AND branch_id = $2 FOR UPDATE',
            [app.campaign_id, branchId]
          )
        ).rows[0];
        if (abc) {
          const curEnrBr = (
            await client.query(
              `SELECT COUNT(*)::int AS cnt FROM admission_enrollments
               WHERE academic_year_id = $1 AND branch_id = $2 AND application_id IN (SELECT id FROM admission_applications WHERE campaign_id = $3)`,
              [academicYearId, branchId, app.campaign_id]
            )
          ).rows[0].cnt;
          if (curEnrBr >= Number(abc.admission_capacity)) {
            throw ApiError.conflict(`Branch "${br.code}" admission seat limit (${abc.admission_capacity}) reached`, 'BRANCH_CAPACITY_FULL');
          }
        }
      }

      let sec = null;
      if (sectionId) {
        sec = (
          await client.query(
            `SELECT s.*, b.code AS branch_code, COALESCE(sc.maximum_capacity, s.max_capacity, 60) AS max_cap
             FROM sections s
             JOIN branches b ON b.id = s.branch_id
             LEFT JOIN section_configurations sc ON sc.section_id = s.id
             WHERE s.id = $1 AND COALESCE(s.is_deleted, FALSE) = FALSE FOR UPDATE OF s`,
            [sectionId]
          )
        ).rows[0];
        if (!sec) throw ApiError.notFound('Target section not found');
        if (Number(sec.branch_id) !== Number(branchId)) {
          throw ApiError.badRequest('Selected section does not belong to the chosen branch', 'SECTION_BRANCH_MISMATCH');
        }
        if (String(sec.status).toUpperCase() !== 'ACTIVE' || !sec.is_active) {
          throw ApiError.badRequest(`Section "${sec.code}" is not ACTIVE`, 'SECTION_INACTIVE');
        }
        const curSecCnt = (
          await client.query(
            "SELECT COUNT(*)::int AS cnt FROM student_enrollments WHERE section_id = $1 AND LOWER(COALESCE(status,'active')) = 'active'",
            [sec.id]
          )
        ).rows[0].cnt;
        if (curSecCnt >= Number(sec.max_cap)) {
          throw ApiError.conflict(`Section "${sec.code}" is at full capacity (${curSecCnt}/${sec.max_cap})`, 'SECTION_CAPACITY_FULL');
        }
      }

      // 2. Check existing canonical student profile to prevent duplicates (or generate sequential Admission Number)
      let student = null;
      if (payload.existingStudentId) {
        student = (await client.query('SELECT * FROM student_profiles WHERE id = $1 AND is_deleted = FALSE', [payload.existingStudentId])).rows[0];
        if (!student) throw ApiError.notFound('Selected existing student profile not found');
      } else {
        const dupStudent = await client.query(
          `SELECT * FROM student_profiles
           WHERE is_deleted = FALSE
             AND date_of_birth = $1::date
             AND TRIM(primary_phone) = TRIM($2)
             AND LOWER(TRIM(first_name)) = LOWER(TRIM($3))
           LIMIT 1`,
          [app.date_of_birth, app.applicant_phone, String(app.applicant_name || '').trim().split(/\s+/)[0]]
        );
        if (dupStudent.rows.length) {
          student = dupStudent.rows[0];
        }
      }

      const admissionNumber = student
        ? student.admission_number
        : payload.manualAdmissionNumber?.trim() || (await generateNextAdmissionNumberTx(client, { academicYearId }));

      if (!student && payload.manualAdmissionNumber) {
        const dupAdm = await client.query(
          'SELECT 1 FROM student_profiles WHERE UPPER(TRIM(admission_number)) = UPPER($1) AND is_deleted = FALSE',
          [admissionNumber]
        );
        if (dupAdm.rows.length) throw ApiError.conflict(`Admission number "${admissionNumber}" already exists`, 'DUPLICATE_ADMISSION_NUMBER');
      }

      // 3. Optional Student Portal User Account Creation
      let studentUserId = student?.user_id || null;
      let setupToken = null;
      const studentEmail = (app.applicant_email || `${admissionNumber.toLowerCase()}@student.college.edu`).trim().toLowerCase();

      if (!studentUserId && (payload.accountMode || 'create') === 'create') {
        const existUsr = await client.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [studentEmail]);
        if (existUsr.rows.length) {
          studentUserId = existUsr.rows[0].id;
        } else {
          const stRole = (await client.query("SELECT id FROM roles WHERE LOWER(name) = 'student' LIMIT 1")).rows[0];
          const passwordHash = await bcrypt.hash(crypto.randomBytes(20).toString('hex'), 10);
          const uName = admissionNumber.toLowerCase().replace(/[^a-z0-9_]/g, '_');
          const uIns = await client.query(
            `INSERT INTO users (email, phone, password_hash, role_id, username, student_id, is_active, force_password_reset)
             VALUES ($1,$2,$3,$4,$5,$6,TRUE,TRUE) RETURNING id`,
            [studentEmail, app.applicant_phone, passwordHash, stRole.id, uName, admissionNumber]
          );
          studentUserId = uIns.rows[0].id;

          setupToken = crypto.randomBytes(20).toString('hex');
          const tokenHash = crypto.createHash('sha256').update(setupToken).digest('hex');
          await client.query(
            `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
             VALUES ($1,$2,CURRENT_TIMESTAMP + INTERVAL '7 days')`,
            [studentUserId, tokenHash]
          );
        }
      }

      // 4. Generate Roll Number if Section assigned
      let rollNumber = null;
      if (sec && payload.assignRollNumber !== false && settings.auto_assign_roll_on_enroll !== false) {
        rollNumber = await generateNextRollNumberTx(client, { section: sec, academicYearId });
      }

      // 5. Create Canonical Student Profile if not matched to an existing student
      if (!student) {
        const parts = String(app.applicant_name || 'Student').trim().split(/\s+/);
        const firstName = parts[0];
        const lastName = parts.slice(1).join(' ') || '';

        const spIns = await client.query(
          `INSERT INTO student_profiles (
             institution_id, user_id, admission_number, roll_number, first_name, last_name,
             gender, date_of_birth, nationality, category, primary_phone,
             personal_email, college_email, present_address, permanent_address,
             state, district, pin_code, previous_school, previous_board,
             previous_passing_year, previous_percentage, tenth_gpa_or_marks,
             profile_photo_url, admission_date, admission_category, status, created_by, updated_by
           ) VALUES (
             1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,CURRENT_DATE,$24,'Active',$25,$25
           ) RETURNING *`,
          [
            studentUserId,
            admissionNumber,
            rollNumber,
            firstName,
            lastName,
            app.gender || 'Other',
            app.date_of_birth,
            app.nationality || 'Indian',
            app.admission_category || 'General',
            app.applicant_phone,
            app.applicant_email || null,
            studentEmail,
            app.current_address || app.permanent_address || '',
            app.permanent_address || '',
            app.state || null,
            app.district || null,
            app.pincode || null,
            app.tenth_school_name || app.previous_institution || '',
            app.tenth_board || app.previous_board || '',
            app.previous_passing_year || null,
            app.previous_percentage || null,
            app.tenth_gpa_or_marks || '',
            app.photo_url || null,
            app.admission_category || 'Admission Portal',
            actor?.id || null,
          ]
        );
        student = spIns.rows[0];
      } else if (studentUserId && !student.user_id) {
        await client.query('UPDATE student_profiles SET user_id = $2 WHERE id = $1', [student.id, studentUserId]);
      }

      if (studentUserId) {
        await client.query(
          `INSERT INTO student_account_links (student_id, user_id, portal_access_status, invitation_sent_at)
           VALUES ($1,$2,'active',$3)
           ON CONFLICT (student_id) DO NOTHING`,
          [student.id, studentUserId, setupToken ? new Date() : null]
        );
      }

      // 6. Create Canonical Academic Year Enrollment (fail cleanly if active enrollment already exists in year)
      const existActiveEnr = await client.query(
        "SELECT id FROM student_enrollments WHERE student_id = $1 AND academic_year_id = $2 AND LOWER(COALESCE(status,'active')) = 'active'",
        [student.id, academicYearId]
      );
      if (!existActiveEnr.rows.length) {
        await client.query(
          `INSERT INTO student_enrollments (
             institution_id, student_id, academic_year_id, year_id, branch_id, section_id,
             roll_number, enrollment_date, status, allocated_by, remarks
           ) VALUES (1,$1,$2,$3,$4,$5,$6,CURRENT_DATE,'active',$7,$8)`,
          [
            student.id,
            academicYearId,
            yearId,
            branchId,
            sec?.id || null,
            rollNumber,
            actor?.id || null,
            `Enrolled via Admission ${app.application_number}`,
          ]
        );
      }

      // 7. Canonical Parent Deduplication & Link (NEVER duplicate parent profile for existing father/guardian phone)
      let parentId = null;
      const lookupPhone = String(app.father_phone || app.guardian_phone || '').trim();
      if (lookupPhone) {
        const existingParent = await client.query(
          'SELECT id, user_id FROM parent_profiles WHERE father_phone = $1 OR guardian_phone = $1 LIMIT 1',
          [lookupPhone]
        );
        if (existingParent.rows.length) {
          parentId = existingParent.rows[0].id;
        } else {
          const pIns = await client.query(
            `INSERT INTO parent_profiles (
               father_name, father_phone, father_occupation, mother_name,
               guardian_name, guardian_phone, guardian_email, guardian_address, email, address
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
            [
              app.father_name || null,
              app.father_phone || null,
              app.parent_occupation || null,
              app.mother_name || null,
              app.guardian_name || app.father_name || 'Parent',
              app.guardian_phone || app.father_phone || null,
              app.parent_email || null,
              app.permanent_address || null,
              app.parent_email || null,
              app.permanent_address || null,
            ]
          );
          parentId = pIns.rows[0].id;
        }
      }

      if (parentId) {
        const existLink = await client.query('SELECT id FROM parent_student_links WHERE parent_id = $1 AND student_id = $2', [
          parentId,
          student.id,
        ]);
        if (!existLink.rows.length) {
          await client.query(
            `INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact, verification_status, verified_by, verified_at)
             VALUES ($1,$2,'Father',TRUE,'verified',$3,CURRENT_TIMESTAMP)`,
            [parentId, student.id, actor?.id || null]
          );
        }
      }

      // 8. Canonical Fee Assignment (Creates student_fee_accounts ledger ONLY — NEVER fakes payments!)
      let feeAccount = null;
      let feeStruct = null;
      if (payload.feeStructureId) {
        feeStruct = (await client.query('SELECT * FROM fee_structures WHERE id = $1 AND is_active = TRUE', [payload.feeStructureId])).rows[0];
      } else {
        feeStruct = (
          await client.query(
            `SELECT * FROM fee_structures
             WHERE branch_id = $1 AND year_id = $2 AND academic_year_id = $3 AND is_active = TRUE
             ORDER BY id ASC LIMIT 1`,
            [branchId, yearId, academicYearId]
          )
        ).rows[0] ||
          (
            await client.query(
              'SELECT * FROM fee_structures WHERE branch_id = $1 AND is_active = TRUE ORDER BY id DESC LIMIT 1',
              [branchId]
            )
          ).rows[0];
      }

      if (feeStruct) {
        const totalFee = Number(feeStruct.total_amount || 0);
        const discPct = Math.min(100, Math.max(0, Number(payload.scholarshipPercentage ?? app.scholarship_percentage ?? 0)));
        const scholarshipDiscount = Math.round(((totalFee * discPct) / 100) * 100) / 100;
        const netPayable = Math.max(0, totalFee - scholarshipDiscount);

        const existAcc = await client.query(
          'SELECT * FROM student_fee_accounts WHERE student_id = $1 AND academic_year_id = $2 LIMIT 1',
          [student.id, academicYearId]
        );
        if (!existAcc.rows.length) {
          const sfaIns = await client.query(
            `INSERT INTO student_fee_accounts (
               student_id, academic_year_id, fee_structure_id, total_fee,
               scholarship_discount, net_payable, total_paid, balance_due, status, payment_status
             ) VALUES ($1,$2,$3,$4,$5,$6,0,$6,'unpaid','unpaid') RETURNING *`,
            [student.id, academicYearId, feeStruct.id, totalFee, scholarshipDiscount, netPayable]
          );
          feeAccount = sfaIns.rows[0];
        } else {
          feeAccount = existAcc.rows[0];
        }
      }

      // 9. Copy verified admission documents into canonical student_documents (without duplicating binaries)
      const admDocs = await client.query(
        'SELECT * FROM admission_document_uploads WHERE application_id = $1',
        [applicationId]
      );
      for (const ad of admDocs.rows) {
        await client.query(
          `INSERT INTO student_documents (
             student_id, document_category, document_title, file_name, file_url,
             mime_type, file_size_bytes, storage_bucket, storage_path, is_restricted,
             verification_status, verified_by, verified_at, uploaded_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,$10,$11,$12,$13)`,
          [
            student.id,
            ad.document_type,
            ad.document_type,
            ad.original_filename,
            `private://${ad.storage_bucket || 'erp-private'}/${ad.storage_path}`,
            ad.mime_type || 'application/octet-stream',
            Number(ad.file_size_bytes || (ad.file_size_kb || 1) * 1024),
            ad.storage_bucket || 'erp-private',
            ad.storage_path,
            String(ad.verification_status || 'PENDING').toLowerCase() === 'verified' ? 'verified' : 'pending',
            ad.reviewed_by,
            ad.reviewed_at,
            actor?.id || null,
          ]
        );
      }

      // 10. Record Admission Enrollment & Sync Application Status + Seat Counters
      const admEnrIns = await client.query(
        `INSERT INTO admission_enrollments (
           application_id, student_id, admission_number, academic_year_id, branch_id,
           year_id, section_id, enrollment_date, parent_linked, parent_profile_id,
           fee_account_id, enrolled_by, approved_by, enrollment_status
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_DATE,$8,$9,$10,$11,$12,'ENROLLED') RETURNING *`,
        [
          applicationId,
          student.id,
          admissionNumber,
          academicYearId,
          branchId,
          yearId,
          sec?.id || null,
          Boolean(parentId),
          parentId,
          feeAccount?.id || null,
          actor?.id || null,
          app.approved_by || actor?.id || null,
        ]
      );

      await client.query(
        `UPDATE admission_applications
         SET status = 'ENROLLED',
             allocated_branch_id = $2,
             allocated_section_id = $3,
             enrolled_student_id = $4,
             enrolled_admission_number = $5,
             enrolled_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [applicationId, branchId, sec?.id || null, student.id, admissionNumber]
      );

      if (app.campaign_id) {
        await client.query(
          'UPDATE admission_seat_allocations SET filled_seats = filled_seats + 1 WHERE campaign_id = $1 AND branch_id = $2',
          [app.campaign_id, branchId]
        );
      }

      await client.query(
        `INSERT INTO student_status_history (student_id, previous_status, new_status, reason, changed_by)
         VALUES ($1, NULL, 'Active', $2, $3)`,
        [student.id, `Matriculated from Admission ${app.application_number}`, actor?.id || null]
      );

      await client.query(
        `INSERT INTO admission_status_history (application_id, previous_status, new_status, changed_by, reason)
         VALUES ($1,$2,'ENROLLED',$3,$4)`,
        [applicationId, app.status, actor?.id || null, `Enrolled cleanly as ${admissionNumber}`]
      );

      await client.query(
        `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
         VALUES ('admission_enrollments', $1, 'STUDENT_ENROLLED', $2, $3)`,
        [
          admEnrIns.rows[0].id,
          actor?.id || null,
          JSON.stringify({ applicationId, studentId: student.id, admissionNumber, branchId, sectionId: sec?.id, feeAccountId: feeAccount?.id }),
        ]
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'ADMISSION_STUDENT_ENROLLED',
        module: 'admissions',
        entityType: 'ADMISSION_ENROLLMENT',
        entityId: admEnrIns.rows[0].id,
        newValues: { studentId: student.id, admissionNumber, branchId, sectionId: sec?.id, rollNumber },
        reason: `Enrolled applicant ${app.application_number}`,
        client,
      });

      return {
        enrollment: admEnrIns.rows[0],
        student,
        admissionNumber,
        rollNumber,
        parentId,
        studentUserId,
        feeAccount,
        branch: br,
        section: sec,
        application: app,
        settings,
      };
    });

    invalidateAdmissionCaches();

    const to = enrolled.application.applicant_email || enrolled.application.parent_email;
    if (to && payload.sendConfirmationEmail !== false) {
      const tpl = enrolled.settings?.email_templates?.enrolled || 'Welcome! Your Admission Number is {{admissionNumber}}.';
      await AdmissionLifecycleService.dispatchAdmissionNotification({
        applicationId,
        to,
        type: 'ENROLLMENT_COMPLETED',
        subject: `Enrollment Confirmed — Admission No: ${enrolled.admissionNumber}`,
        bodyText: tpl
          .replaceAll('{{admissionNumber}}', enrolled.admissionNumber)
          .replaceAll('{{applicationNumber}}', enrolled.application.application_number)
          .replaceAll('{{branch}}', enrolled.branch.code),
        actorId: actor?.id || null,
      });
    }

    return enrolled;
  },

  async listEnrollments({ academicYearId = null, branchId = null, page = 1, limit = 30 } = {}) {
    const res = await query(
      `SELECT ae.*, aa.application_number, aa.applicant_name, aa.applicant_phone,
              sp.admission_number AS canonical_admission_number, sp.status AS student_status,
              b.code AS branch_code, b.name AS branch_name, s.name AS section_name,
              ay.name AS academic_year_name,
              sfa.net_payable AS fee_assigned, sfa.total_paid AS fee_paid, sfa.balance_due AS fee_balance
       FROM admission_enrollments ae
       JOIN admission_applications aa ON aa.id = ae.application_id
       JOIN student_profiles sp ON sp.id = ae.student_id
       LEFT JOIN branches b ON b.id = ae.branch_id
       LEFT JOIN sections s ON s.id = ae.section_id
       LEFT JOIN academic_years ay ON ay.id = ae.academic_year_id
       LEFT JOIN student_fee_accounts sfa ON sfa.id = ae.fee_account_id
       WHERE ($1::int IS NULL OR ae.academic_year_id = $1)
         AND ($2::int IS NULL OR ae.branch_id = $2)
       ORDER BY ae.created_at DESC
       LIMIT $3 OFFSET $4`,
      [academicYearId ? Number(academicYearId) : null, branchId ? Number(branchId) : null, Number(limit) || 30, ((Number(page) || 1) - 1) * (Number(limit) || 30)]
    );
    return res.rows;
  },

  // ------------------ Admission Payment Integration (Zero Duplicate Ledger) ------------------
  async listAdmissionPayments({ campaignId = null, paymentStatus = null, search = '' } = {}) {
    const sp = search?.trim() ? `%${search.trim()}%` : null;
    const res = await query(
      `SELECT aa.id AS application_id, aa.application_number, aa.applicant_name, aa.applicant_phone,
              aa.application_fee_amount, aa.payment_status, aa.payment_method, aa.payment_reference,
              aa.receipt_number, aa.payment_date, aa.application_fee_paid,
              b.code AS branch_code, ay.name AS academic_year_name,
              p.id AS canonical_payment_id, p.verification_status AS canonical_verification_status
       FROM admission_applications aa
       LEFT JOIN branches b ON b.id = COALESCE(aa.allocated_branch_id, aa.first_preference_branch_id, aa.target_branch_id)
       LEFT JOIN academic_years ay ON ay.id = aa.academic_year_id
       LEFT JOIN payments p ON p.id = COALESCE(aa.application_fee_payment_id, aa.admission_fee_payment_id)
       WHERE aa.is_archived = FALSE
         AND ($1::int IS NULL OR aa.campaign_id = $1)
         AND ($2::text IS NULL OR UPPER(COALESCE(aa.payment_status,'UNPAID')) = UPPER($2))
         AND ($3::text IS NULL OR aa.application_number ILIKE $3 OR aa.applicant_name ILIKE $3 OR COALESCE(aa.payment_reference,'') ILIKE $3)
       ORDER BY aa.payment_date DESC NULLS LAST, aa.created_at DESC
       LIMIT 200`,
      [campaignId ? Number(campaignId) : null, paymentStatus || null, sp]
    );
    return res.rows;
  },

  async createPaymentOrder(payload, actor = null) {
    return withTransaction(async (client) => {
      const app = (await client.query('SELECT * FROM admission_applications WHERE id = $1 FOR UPDATE', [payload.applicationId])).rows[0];
      if (!app) throw ApiError.notFound('Admission application not found');

      if (payload.paymentChannel === 'offline_utr' || payload.paymentChannel === 'cash' || payload.paymentChannel === 'dd') {
        if (!String(payload.transactionReference || '').trim()) {
          throw ApiError.badRequest('Transaction / UTR / DD reference number is required for offline submissions', 'UTR_REQUIRED');
        }
        // Offline / UTR submissions NEVER auto-verify! Must stay SUBMITTED until Accountant/Admin approves.
        await client.query(
          `UPDATE admission_applications
           SET payment_status = 'SUBMITTED',
               payment_method = $2,
               payment_reference = $3,
               application_fee_amount = $4,
               payment_date = CURRENT_TIMESTAMP,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [app.id, payload.paymentChannel, payload.transactionReference.trim(), payload.amount]
        );
        await client.query(
          `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
           VALUES ('admission_payments', $1, 'OFFLINE_PAYMENT_SUBMITTED', $2, $3)`,
          [app.id, actor?.id || null, JSON.stringify({ amount: payload.amount, ref: payload.transactionReference, status: 'SUBMITTED_PENDING_VERIFY' })]
        );
        invalidateAdmissionCaches();
        return {
          mode: 'offline_submitted',
          paymentStatus: 'SUBMITTED',
          applicationId: app.id,
          reference: payload.transactionReference.trim(),
          message: 'Payment reference submitted. Awaiting verification by college accounts desk.',
        };
      }

      const orderId = `order_adm_${crypto.randomBytes(6).toString('hex')}`;
      const receiptNo = `ADM-REC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      await client.query(
        `UPDATE admission_applications
         SET payment_status = 'PENDING',
             payment_method = 'razorpay',
             payment_reference = $2,
             receipt_number = $3,
             application_fee_amount = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [app.id, orderId, receiptNo, payload.amount]
      );

      invalidateAdmissionCaches();
      return {
        mode: 'gateway_order',
        orderId,
        receiptNumber: receiptNo,
        amount: payload.amount,
        currency: 'INR',
        applicationId: app.id,
        applicationNumber: app.application_number,
        keyId: env.RAZORPAY_KEY_ID || null,
      };
    });
  },

  async verifyPayment(payload, actor = null) {
    return withTransaction(async (client) => {
      const app = (await client.query('SELECT * FROM admission_applications WHERE id = $1 FOR UPDATE', [payload.applicationId])).rows[0];
      if (!app) throw ApiError.notFound('Application not found');

      // Accountant / Chairman / Principal verifying manual UTR or offline payment
      if (payload.verificationStatus) {
        const actorRole = String(actor?.role || '').toLowerCase();
        if (!['accountant', 'chairman', 'super_admin', 'principal'].includes(actorRole)) {
          throw ApiError.forbidden('Only Accounts / Administration can verify admission payments');
        }

        const isVerified = payload.verificationStatus === 'VERIFIED';
        const recNo = app.receipt_number || `ADM-REC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

        let paymentId = null;
        if (isVerified && app.enrolled_student_id) {
          const payIns = await client.query(
            `INSERT INTO payments (
               student_id, payment_mode, payment_method, amount, payment_number, receipt_number,
               transaction_reference, status, verification_status, verified_by, verified_at
             ) VALUES ($1,$2,$2,$3,$4,$5,$6,'verified','verified',$7,CURRENT_TIMESTAMP) RETURNING id`,
            [
              app.enrolled_student_id,
              app.payment_method || 'offline_utr',
              app.application_fee_amount || 500,
              `PAY-${Date.now()}`,
              recNo,
              app.payment_reference || payload.orderId,
              actor?.id || null,
            ]
          );
          paymentId = payIns.rows[0].id;
        }

        await client.query(
          `UPDATE admission_applications
           SET payment_status = $2,
               application_fee_paid = $3,
               receipt_number = $4,
               application_fee_payment_id = COALESCE($5, application_fee_payment_id),
               payment_date = CURRENT_TIMESTAMP,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [app.id, isVerified ? 'VERIFIED' : 'FAILED', isVerified, recNo, paymentId]
        );

        await client.query(
          `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
           VALUES ('admission_payments', $1, $2, $3, $4)`,
          [app.id, isVerified ? 'PAYMENT_VERIFIED' : 'PAYMENT_REJECTED', actor?.id || null, JSON.stringify({ receipt: recNo, reason: payload.rejectionReason })]
        );

        invalidateAdmissionCaches();
        return { applicationId: app.id, paymentStatus: isVerified ? 'VERIFIED' : 'FAILED', receiptNumber: recNo };
      }

      // Gateway signature verification
      if (env.RAZORPAY_KEY_SECRET) {
        if (!payload.paymentId || !payload.signature) {
          throw ApiError.badRequest('Gateway paymentId and HMAC signature are required for verification', 'SIGNATURE_MISSING');
        }
        const expectedSig = crypto
          .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
          .update(`${payload.orderId}|${payload.paymentId}`)
          .digest('hex');
        if (expectedSig !== payload.signature) {
          throw ApiError.badRequest('Payment signature verification failed', 'INVALID_PAYMENT_SIGNATURE');
        }
      } else if (!payload.paymentId) {
        throw ApiError.badRequest('Payment transaction ID is required', 'PAYMENT_ID_REQUIRED');
      }

      const recNo = app.receipt_number || `ADM-REC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      await client.query(
        `UPDATE admission_applications
         SET payment_status = 'VERIFIED',
             application_fee_paid = TRUE,
             payment_reference = $2,
             receipt_number = $3,
             payment_date = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [app.id, payload.paymentId, recNo]
      );

      await client.query(
        `INSERT INTO admission_audit_logs (entity_type, entity_id, action, performed_by, details)
         VALUES ('admission_payments', $1, 'GATEWAY_PAYMENT_VERIFIED', $2, $3)`,
        [app.id, actor?.id || null, JSON.stringify({ orderId: payload.orderId, paymentId: payload.paymentId, receiptNumber: recNo })]
      );

      invalidateAdmissionCaches();
      return { applicationId: app.id, paymentStatus: 'VERIFIED', receiptNumber: recNo, paymentId: payload.paymentId };
    });
  },
};
