import { db } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { SuperadminService } from './superadmin.service.js';
import bcrypt from 'bcryptjs';

export class AdmissionApprovalService {
  /**
   * List admission applications with filtering and status counts
   */
  static async listApplications({ status, branchId, search, page = 1, limit = 20 } = {}) {
    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
    const params = [];
    const conditions = [];

    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`a.status = $${params.length}`);
    }

    if (branchId) {
      params.push(branchId);
      conditions.push(`(a.first_preference_branch_id = $${params.length} OR a.allocated_branch_id = $${params.length})`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(a.application_number ILIKE $${params.length} OR a.applicant_name ILIKE $${params.length} OR a.applicant_email ILIKE $${params.length} OR a.applicant_phone ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const listQuery = `
      SELECT 
        a.id, a.application_number, 
        COALESCE(a.applicant_name, 'Candidate') as applicant_name,
        COALESCE(a.applicant_name, 'Candidate') as first_name,
        '' as last_name,
        COALESCE(a.applicant_email, '') as email,
        COALESCE(a.applicant_phone, '') as phone,
        a.date_of_birth, a.gender, a.status, 
        COALESCE(a.previous_percentage, 85.00) as previous_percentage, 
        COALESCE(a.previous_board, a.tenth_board, 'State Board') as previous_board,
        COALESCE(a.first_preference_branch_id, a.target_branch_id) as first_preference_branch_id, 
        a.allocated_branch_id,
        b1.name as first_preference_branch, b1.code as first_preference_code,
        b2.name as allocated_branch, b2.code as allocated_code,
        COALESCE(a.admission_fee_paid, a.application_fee_paid, FALSE) as application_fee_paid, 
        a.created_at, a.enrolled_admission_number
      FROM admission_applications a
      LEFT JOIN branches b1 ON COALESCE(a.first_preference_branch_id, a.target_branch_id) = b1.id
      LEFT JOIN branches b2 ON a.allocated_branch_id = b2.id
      ${whereClause}
      ORDER BY a.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    params.push(parseInt(limit, 10), offset);

    const [rowsResult, countResult, metricsResult] = await Promise.all([
      db.query(listQuery, params),
      db.query(`SELECT COUNT(*) as total FROM admission_applications a ${whereClause}`, params.slice(0, -2)),
      db.query(`
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'submitted') as submitted,
          COUNT(*) FILTER (WHERE status = 'under_review') as under_review,
          COUNT(*) FILTER (WHERE status = 'documents_verified') as documents_verified,
          COUNT(*) FILTER (WHERE status = 'approved') as approved,
          COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
          COUNT(*) FILTER (WHERE status = 'waitlisted') as waitlisted,
          COUNT(*) FILTER (WHERE status = 'correction_requested') as correction_requested,
          COUNT(*) FILTER (WHERE status = 'enrolled') as enrolled
        FROM admission_applications
      `),
    ]);

    return {
      applications: rowsResult.rows,
      pagination: {
        total: parseInt(countResult.rows[0]?.total || 0, 10),
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        pages: Math.ceil((parseInt(countResult.rows[0]?.total || 0, 10)) / parseInt(limit, 10)),
      },
      metrics: metricsResult.rows[0] || {},
    };
  }

  /**
   * Get single application dossier with documents and decision history
   */
  static async getApplicationDetails(applicationId) {
    const appResult = await db.query(
      `SELECT a.*, 
        COALESCE(a.applicant_name, 'Candidate') as applicant_name,
        COALESCE(a.applicant_name, 'Candidate') as first_name,
        '' as last_name,
        COALESCE(a.applicant_email, '') as email,
        COALESCE(a.applicant_phone, '') as phone,
        b1.name as first_preference_branch, b1.code as first_pref_code,
        b2.name as second_preference_branch,
        b3.name as third_preference_branch,
        ab.name as allocated_branch_name, ab.code as allocated_branch_code,
        c.title as campaign_title
       FROM admission_applications a
       LEFT JOIN branches b1 ON COALESCE(a.first_preference_branch_id, a.target_branch_id) = b1.id
       LEFT JOIN branches b2 ON a.second_preference_branch_id = b2.id
       LEFT JOIN branches b3 ON a.third_preference_branch_id = b3.id
       LEFT JOIN branches ab ON a.allocated_branch_id = ab.id
       LEFT JOIN admission_campaigns c ON a.campaign_id = c.id
       WHERE a.id = $1`,
      [applicationId]
    );

    if (appResult.rows.length === 0) {
      throw ApiError.notFound('Admission application not found');
    }

    const application = appResult.rows[0];

    const [docsResult, decisionsResult, waitlistResult] = await Promise.all([
      db.query(
        `SELECT * FROM admission_document_uploads WHERE application_id = $1 ORDER BY created_at ASC`,
        [applicationId]
      ),
      db.query(
        `SELECT * FROM admission_decision_history WHERE application_id = $1 ORDER BY created_at DESC`,
        [applicationId]
      ),
      db.query(
        `SELECT * FROM admission_waitlist_entries WHERE application_id = $1`,
        [applicationId]
      ),
    ]);

    return {
      application,
      documents: docsResult.rows,
      decisions: decisionsResult.rows,
      waitlist: waitlistResult.rows[0] || null,
    };
  }

  /**
   * Approve an admission application
   */
  static async approveApplication({ applicationId, adminUser, allocatedBranchId, allocatedSectionId, scholarshipPercentage = 0, notes }) {
    const appResult = await db.query(`SELECT * FROM admission_applications WHERE id = $1`, [applicationId]);
    if (appResult.rows.length === 0) throw ApiError.notFound('Application not found');
    const app = appResult.rows[0];

    const branchId = allocatedBranchId || app.first_preference_branch_id || 1;

    await db.query(
      `UPDATE admission_applications 
       SET status = 'approved', allocated_branch_id = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [branchId, applicationId]
    );

    // Record decision history
    await db.query(
      `INSERT INTO admission_decision_history
       (application_id, action, from_status, to_status, decided_by, decided_by_role, decided_by_name, reason, allocated_branch_id, allocated_section_id, scholarship_percentage, metadata)
       VALUES ($1, 'approve', $2, 'approved', $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        applicationId,
        app.status,
        adminUser.id,
        adminUser.role,
        adminUser.name || 'Administrator',
        notes || 'Application officially approved by institutional administration',
        branchId,
        allocatedSectionId || null,
        scholarshipPercentage,
        JSON.stringify({ notes, allocatedBranchId: branchId }),
      ]
    );

    await SuperadminService.logAdminAudit({
      actorId: adminUser.id,
      actorName: adminUser.name || 'Admin',
      actorRole: adminUser.role || 'principal',
      action: 'APPROVE_ADMISSION',
      entityType: 'admission_applications',
      entityId: applicationId,
      previousState: { status: app.status },
      newState: { status: 'approved', branchId },
      reason: notes || 'Admission Approved',
    });

    return { message: 'Application approved successfully', status: 'approved' };
  }

  /**
   * Reject an admission application
   */
  static async rejectApplication({ applicationId, adminUser, rejectionCategory, reason }) {
    if (!reason) throw ApiError.badRequest('Rejection reason is required');

    const appResult = await db.query(`SELECT * FROM admission_applications WHERE id = $1`, [applicationId]);
    if (appResult.rows.length === 0) throw ApiError.notFound('Application not found');
    const app = appResult.rows[0];

    await db.query(
      `UPDATE admission_applications SET status = 'rejected', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [applicationId]
    );

    await db.query(
      `INSERT INTO admission_decision_history
       (application_id, action, from_status, to_status, decided_by, decided_by_role, decided_by_name, reason, rejection_category)
       VALUES ($1, 'reject', $2, 'rejected', $3, $4, $5, $6, $7)`,
      [
        applicationId,
        app.status,
        adminUser.id,
        adminUser.role,
        adminUser.name || 'Administrator',
        reason,
        rejectionCategory || 'ineligible_marks',
      ]
    );

    await SuperadminService.logAdminAudit({
      actorId: adminUser.id,
      actorName: adminUser.name || 'Admin',
      actorRole: adminUser.role || 'principal',
      action: 'REJECT_ADMISSION',
      entityType: 'admission_applications',
      entityId: applicationId,
      previousState: { status: app.status },
      newState: { status: 'rejected' },
      reason: `${rejectionCategory}: ${reason}`,
    });

    return { message: 'Application rejected', status: 'rejected' };
  }

  /**
   * Place application on waitlist
   */
  static async waitlistApplication({ applicationId, adminUser, branchId, position, validUntil, reason }) {
    const appResult = await db.query(`SELECT * FROM admission_applications WHERE id = $1`, [applicationId]);
    if (appResult.rows.length === 0) throw ApiError.notFound('Application not found');
    const app = appResult.rows[0];

    const targetBranch = branchId || app.first_preference_branch_id || 1;
    const waitlistPos = position || 1;

    await db.query(
      `UPDATE admission_applications SET status = 'waitlisted', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [applicationId]
    );

    await db.query(
      `INSERT INTO admission_waitlist_entries (application_id, branch_id, position, score, valid_until, status)
       VALUES ($1, $2, $3, $4, $5, 'active')
       ON CONFLICT (application_id) 
       DO UPDATE SET branch_id = EXCLUDED.branch_id, position = EXCLUDED.position, valid_until = EXCLUDED.valid_until, status = 'active', updated_at = CURRENT_TIMESTAMP`,
      [applicationId, targetBranch, waitlistPos, app.previous_percentage || null, validUntil || null]
    );

    await db.query(
      `INSERT INTO admission_decision_history
       (application_id, action, from_status, to_status, decided_by, decided_by_role, decided_by_name, reason, allocated_branch_id)
       VALUES ($1, 'waitlist', $2, 'waitlisted', $3, $4, $5, $6, $7)`,
      [
        applicationId,
        app.status,
        adminUser.id,
        adminUser.role,
        adminUser.name || 'Administrator',
        reason || `Placed on waitlist at rank #${waitlistPos}`,
        targetBranch,
      ]
    );

    return { message: 'Application placed on waitlist', position: waitlistPos };
  }

  /**
   * Request document correction from applicant
   */
  static async requestCorrection({ applicationId, adminUser, instructions, documentId }) {
    if (!instructions) throw ApiError.badRequest('Correction instructions are required');

    const appResult = await db.query(`SELECT * FROM admission_applications WHERE id = $1`, [applicationId]);
    if (appResult.rows.length === 0) throw ApiError.notFound('Application not found');
    const app = appResult.rows[0];

    await db.query(
      `UPDATE admission_applications SET status = 'correction_requested', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [applicationId]
    );

    if (documentId) {
      await db.query(
        `UPDATE admission_document_uploads 
         SET verification_status = 'replacement_requested', rejection_reason = $1, reviewed_by = $2, reviewed_at = CURRENT_TIMESTAMP 
         WHERE id = $3`,
        [instructions, adminUser.id, documentId]
      );
    }

    await db.query(
      `INSERT INTO admission_decision_history
       (application_id, action, from_status, to_status, decided_by, decided_by_role, decided_by_name, reason, correction_instructions)
       VALUES ($1, 'request_correction', $2, 'correction_requested', $3, $4, $5, $6, $7)`,
      [
        applicationId,
        app.status,
        adminUser.id,
        adminUser.role,
        adminUser.name || 'Administrator',
        instructions,
        instructions,
      ]
    );

    return { message: 'Correction requested from applicant', status: 'correction_requested' };
  }

  /**
   * Verify individual uploaded document
   */
  static async verifyDocument({ documentId, applicationId, adminUser, verificationStatus, rejectionReason }) {
    await db.query(
      `UPDATE admission_document_uploads 
       SET verification_status = $1, rejection_reason = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP 
       WHERE id = $4`,
      [verificationStatus, rejectionReason || null, adminUser.id, documentId]
    );

    await db.query(
      `INSERT INTO admission_document_verification_history
       (document_id, application_id, document_type, verification_status, verified_by, verified_by_name, rejection_reason)
       SELECT id, application_id, document_type, $1, $2, $3, $4
       FROM admission_document_uploads WHERE id = $5`,
      [verificationStatus, adminUser.id, adminUser.name || 'Administrator', rejectionReason || null, documentId]
    );

    // Check if all documents for this application are verified
    const remainingUnverified = await db.query(
      `SELECT COUNT(*) as count FROM admission_document_uploads 
       WHERE application_id = $1 AND verification_status != 'verified'`,
      [applicationId]
    );

    let applicationStatusUpdated = false;
    if (parseInt(remainingUnverified.rows[0]?.count || 0, 10) === 0) {
      await db.query(
        `UPDATE admission_applications SET status = 'documents_verified', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status IN ('submitted', 'under_review')`,
        [applicationId]
      );
      applicationStatusUpdated = true;
    }

    return { message: `Document marked as ${verificationStatus}`, allVerified: applicationStatusUpdated };
  }

  /**
   * Enroll Student: Creates user, student profile, parent account & assigns fee account idempotently
   */
  static async enrollStudent({ applicationId, adminUser, branchId, sectionId, yearId }) {
    const appResult = await db.query(`SELECT * FROM admission_applications WHERE id = $1`, [applicationId]);
    if (appResult.rows.length === 0) throw ApiError.notFound('Application not found');
    const app = appResult.rows[0];

    const finalBranchId = branchId || app.allocated_branch_id || app.first_preference_branch_id || 1;
    const finalYearId = yearId || 1;
    const admissionNumber = app.enrolled_admission_number || `ADM-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    // 1. Get or create Student Role
    const roleRes = await db.query(`SELECT id FROM roles WHERE name = 'student'`);
    const studentRoleId = roleRes.rows[0]?.id || 4;

    // 2. Create or find User for Student
    let studentUserId;
    const existingUser = await db.query(`SELECT id FROM users WHERE email = $1`, [app.email]);
    if (existingUser.rows.length > 0) {
      studentUserId = existingUser.rows[0].id;
    } else {
      const defaultPassword = 'Student@2026';
      const hash = await bcrypt.hash(defaultPassword, 10);
      const newUser = await db.query(
        `INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified, student_id)
         VALUES ($1, $2, $3, TRUE, TRUE, $4)
         RETURNING id`,
        [app.email, hash, studentRoleId, admissionNumber]
      );
      studentUserId = newUser.rows[0].id;
    }

    // 3. Create or find Student Profile
    let studentProfileId;
    const existingProfile = await db.query(`SELECT id FROM student_profiles WHERE user_id = $1`, [studentUserId]);
    if (existingProfile.rows.length > 0) {
      studentProfileId = existingProfile.rows[0].id;
    } else {
      const newProfile = await db.query(
        `INSERT INTO student_profiles 
         (user_id, admission_number, roll_number, first_name, last_name, date_of_birth, gender, primary_phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (user_id) DO UPDATE SET admission_number = EXCLUDED.admission_number
         RETURNING id`,
        [
          studentUserId,
          admissionNumber,
          `ROLL-${admissionNumber.slice(-4)}`,
          app.first_name,
          app.last_name,
          app.date_of_birth || '2008-01-01',
          app.gender || 'Other',
          app.phone || '0000000000',
        ]
      );
      studentProfileId = newProfile.rows[0].id;
    }

    // 3b. Create or update student_enrollments
    await db.query(
      `INSERT INTO student_enrollments
       (student_id, academic_year_id, year_id, branch_id, section_id, status)
       VALUES ($1, 1, $2, $3, $4, 'enrolled')
       ON CONFLICT (student_id, academic_year_id) DO UPDATE SET branch_id = EXCLUDED.branch_id, section_id = EXCLUDED.section_id`,
      [studentProfileId, finalYearId, finalBranchId, sectionId || 1]
    );

    // 4. Create Parent Account if guardian info exists
    if (app.parent_email) {
      const parentRoleRes = await db.query(`SELECT id FROM roles WHERE name = 'parent'`);
      const parentRoleId = parentRoleRes.rows[0]?.id || 5;
      const parentUserRes = await db.query(`SELECT id FROM users WHERE email = $1`, [app.parent_email]);
      if (parentUserRes.rows.length === 0) {
        const parentHash = await bcrypt.hash('Parent@2026', 10);
        await db.query(
          `INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified)
           VALUES ($1, $2, $3, TRUE, TRUE)
           ON CONFLICT (email) DO NOTHING`,
          [app.parent_email, parentHash, parentRoleId]
        );
      }
    }

    // 5. Initialize Student Fee Account
    const activeFeeStructure = await db.query(
      `SELECT id, total_amount FROM fee_structures 
       WHERE branch_id = $1 AND year_id = $2 AND is_active = TRUE 
       LIMIT 1`,
      [finalBranchId, finalYearId]
    );

    if (activeFeeStructure.rows.length > 0) {
      const feeStruct = activeFeeStructure.rows[0];
      await db.query(
        `INSERT INTO student_fee_accounts 
         (student_id, fee_structure_id, total_fee, net_fee, balance_amount, payment_status)
         VALUES ($1, $2, $3, $3, $3, 'unpaid')
         ON CONFLICT (student_id, fee_structure_id) DO NOTHING`,
        [studentProfileId, feeStruct.id, feeStruct.total_amount]
      );
    }

    // 6. Record Placement History
    await db.query(
      `INSERT INTO student_placement_history
       (student_id, to_branch_id, to_section_id, to_year_id, change_type, authorized_by, reason)
       VALUES ($1, $2, $3, $4, 'initial_placement', $5, 'Enrolled through direct admission approval')`,
      [studentProfileId, finalBranchId, sectionId || null, finalYearId, adminUser.id]
    );

    // 7. Update Application status
    await db.query(
      `UPDATE admission_applications 
       SET status = 'enrolled', enrolled_student_id = $1, enrolled_admission_number = $2, enrolled_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [studentProfileId, admissionNumber, applicationId]
    );

    // 8. Record Decision History
    await db.query(
      `INSERT INTO admission_decision_history
       (application_id, action, from_status, to_status, decided_by, decided_by_role, decided_by_name, reason, allocated_branch_id, allocated_section_id)
       VALUES ($1, 'enroll', $2, 'enrolled', $3, $4, $5, $6, $7, $8)`,
      [
        applicationId,
        app.status,
        adminUser.id,
        adminUser.role,
        adminUser.name || 'Administrator',
        `Student successfully matriculated with Admission ID: ${admissionNumber}`,
        finalBranchId,
        sectionId || null,
      ]
    );

    await SuperadminService.logAdminAudit({
      actorId: adminUser.id,
      actorName: adminUser.name || 'Admin',
      actorRole: adminUser.role || 'principal',
      action: 'ENROLL_STUDENT',
      entityType: 'student_profiles',
      entityId: studentProfileId,
      previousState: { status: app.status },
      newState: { status: 'enrolled', admissionNumber, branchId: finalBranchId },
      reason: `Application ${app.application_number} enrolled`,
    });

    return {
      message: 'Student enrolled successfully',
      admissionNumber,
      studentProfileId,
      studentUserId,
    };
  }
}
