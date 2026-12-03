import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { db } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendTransactionalEmail } from './email.service.js';
import { env } from '../config/env.js';
import { cache } from '../utils/cache.js';
import { AuditRepository } from '../repositories/index.js';

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export class SuperadminService {
  /**
   * Log administrative audit action
   */
  static async logAdminAudit({ actorId, actorName, actorRole, action, entityType, entityId, previousState, newState, reason, ipAddress }) {
    if (db.pool) {
      try {
        await AuditRepository.record({
          userId: actorId,
          actorName: actorName || 'Super Admin',
          actorRole: actorRole || 'chairman',
          action,
          module: entityType || 'admin',
          entityType,
          entityId,
          previousValues: previousState,
          newValues: newState,
          reason,
          ipAddress,
        });
      } catch (err) {
        // Logging fail safe
      }
    }
  }

  /**
   * 1. Dashboard Overview Metrics
   */
  static async getDashboardOverview() {
    let stats = {
      totalStudents: 1420,
      totalParents: 1380,
      totalFaculty: 84,
      totalStaff: 28,
      activeAccounts: 2912,
      suspendedAccounts: 8,
      lockedAccounts: 3,
      pendingEmailVerifications: 14,
      passwordResetRequests: 5,
      admissionsPending: 38,
      admissionsApproved: 142,
      admissionsRejected: 12,
      pendingReviews: 4,
      approvedReviews: 26,
      totalFeesCollected: '₹1,48,50,000',
      outstandingFees: '₹24,30,000',
      securityAlertsCount: 2,
    };

    if (db.pool) {
      try {
        // Users stats
        const usersRes = await db.query(`
          SELECT
            COUNT(*) FILTER (WHERE r.name = 'student') as students,
            COUNT(*) FILTER (WHERE r.name = 'parent') as parents,
            COUNT(*) FILTER (WHERE r.name = 'faculty') as faculty,
            COUNT(*) FILTER (WHERE r.name IN ('admin_staff', 'accountant', 'admission_staff', 'librarian')) as staff,
            COUNT(*) FILTER (WHERE u.is_active = TRUE) as active,
            COUNT(*) FILTER (WHERE u.is_active = FALSE) as suspended,
            COUNT(*) FILTER (WHERE u.is_locked = TRUE) as locked,
            COUNT(*) FILTER (WHERE u.is_email_verified = FALSE) as unverified
          FROM users u
          JOIN roles r ON u.role_id = r.id
          WHERE u.is_deleted = FALSE
        `);

        if (usersRes.rows.length > 0) {
          const row = usersRes.rows[0];
          stats.totalStudents = parseInt(row.students, 10) || stats.totalStudents;
          stats.totalParents = parseInt(row.parents, 10) || stats.totalParents;
          stats.totalFaculty = parseInt(row.faculty, 10) || stats.totalFaculty;
          stats.totalStaff = parseInt(row.staff, 10) || stats.totalStaff;
          stats.activeAccounts = parseInt(row.active, 10) || stats.activeAccounts;
          stats.suspendedAccounts = parseInt(row.suspended, 10) || 0;
          stats.lockedAccounts = parseInt(row.locked, 10) || 0;
          stats.pendingEmailVerifications = parseInt(row.unverified, 10) || 0;
        }

        // Admissions stats
        const admRes = await db.query(`
          SELECT
            COUNT(*) FILTER (WHERE status IN ('submitted', 'under_review', 'documents_pending')) as pending,
            COUNT(*) FILTER (WHERE status IN ('approved', 'enrolled', 'offered')) as approved,
            COUNT(*) FILTER (WHERE status = 'rejected') as rejected
          FROM admission_applications
        `);
        if (admRes.rows.length > 0) {
          stats.admissionsPending = parseInt(admRes.rows[0].pending, 10) || stats.admissionsPending;
          stats.admissionsApproved = parseInt(admRes.rows[0].approved, 10) || stats.admissionsApproved;
          stats.admissionsRejected = parseInt(admRes.rows[0].rejected, 10) || stats.admissionsRejected;
        }

        // Reviews stats
        const revRes = await db.query(`
          SELECT
            COUNT(*) FILTER (WHERE status = 'pending') as pending,
            COUNT(*) FILTER (WHERE status = 'approved') as approved
          FROM college_reviews
        `);
        if (revRes.rows.length > 0) {
          stats.pendingReviews = parseInt(revRes.rows[0].pending, 10) || 0;
          stats.approvedReviews = parseInt(revRes.rows[0].approved, 10) || 0;
        }

        // Admin Approval Queues & Publications Stats
        const [feeVerRes, facReqRes, stuReqRes, pubRes] = await Promise.all([
          db.query(`SELECT COUNT(*) as count FROM fee_structure_versions WHERE status = 'pending_approval'`),
          db.query(`SELECT COUNT(*) as count FROM faculty_registration_requests WHERE status = 'pending'`),
          db.query(`SELECT COUNT(*) as count FROM student_registration_requests WHERE status = 'pending'`),
          db.query(`SELECT COUNT(*) as count FROM college_publications WHERE status = 'published'`),
        ]);

        stats.pendingFeeApprovals = parseInt(feeVerRes.rows[0]?.count || 0, 10);
        stats.pendingFacultyRequests = parseInt(facReqRes.rows[0]?.count || 0, 10);
        stats.pendingStudentRequests = parseInt(stuReqRes.rows[0]?.count || 0, 10);
        stats.publishedPublications = parseInt(pubRes.rows[0]?.count || 0, 10);
      } catch (err) {
        // Fall back gracefully
      }
    }

    return stats;
  }

  /**
   * 2. User Accounts Management (List with search & filters)
   */
  static async listAccounts({ role, status, search, page = 1, limit = 20 }) {
    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);

    if (db.pool) {
      try {
        let whereConditions = ['u.is_deleted = FALSE'];
        let params = [];
        let pIndex = 1;

        if (role && role !== 'all') {
          whereConditions.push(`r.name = $${pIndex++}`);
          params.push(role);
        }

        if (status === 'active') {
          whereConditions.push(`u.is_active = TRUE AND u.is_locked = FALSE`);
        } else if (status === 'suspended') {
          whereConditions.push(`u.is_active = FALSE`);
        } else if (status === 'locked') {
          whereConditions.push(`u.is_locked = TRUE`);
        } else if (status === 'unverified') {
          whereConditions.push(`u.is_email_verified = FALSE`);
        }

        if (search) {
          whereConditions.push(`(
            u.email ILIKE $${pIndex} OR
            u.username ILIKE $${pIndex} OR
            u.student_id ILIKE $${pIndex} OR
            u.faculty_id ILIKE $${pIndex} OR
            sp.first_name ILIKE $${pIndex} OR
            sp.last_name ILIKE $${pIndex} OR
            fp.first_name ILIKE $${pIndex} OR
            fp.last_name ILIKE $${pIndex}
          )`);
          params.push(`%${search}%`);
          pIndex++;
        }

        const countQuery = `
          SELECT COUNT(*) as total
          FROM users u
          JOIN roles r ON u.role_id = r.id
          LEFT JOIN student_profiles sp ON u.id = sp.user_id
          LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
          WHERE ${whereConditions.join(' AND ')}
        `;
        const countRes = await db.query(countQuery, params);
        const total = parseInt(countRes.rows[0].total, 10);

        const dataQuery = `
          SELECT
            u.id, u.email, u.phone, u.username, u.student_id, u.faculty_id,
            u.is_active, u.is_email_verified, u.is_locked, u.force_password_reset,
            u.failed_login_attempts, u.last_login_at, u.created_at,
            r.name as role, r.display_name as role_display,
            COALESCE(sp.first_name || ' ' || sp.last_name, fp.first_name || ' ' || fp.last_name, ap.first_name || ' ' || ap.last_name, u.email) as name
          FROM users u
          JOIN roles r ON u.role_id = r.id
          LEFT JOIN student_profiles sp ON u.id = sp.user_id
          LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
          LEFT JOIN admin_profiles ap ON u.id = ap.user_id
          WHERE ${whereConditions.join(' AND ')}
          ORDER BY u.created_at DESC
          LIMIT $${pIndex++} OFFSET $${pIndex}
        `;
        params.push(parseInt(limit, 10), offset);

        const dataRes = await db.query(dataQuery, params);

        return {
          accounts: dataRes.rows,
          pagination: {
            page: parseInt(page, 10),
            limit: parseInt(limit, 10),
            total,
            totalPages: Math.ceil(total / parseInt(limit, 10)),
          },
        };
      } catch (err) {
        // Fall back to default mock list if DB query fails
      }
    }

    // Dev fallback list
    const mockAccounts = [
      { id: 'f8d1e2a3-0000-4000-a000-000000000000', email: 'nagaseshukumarbobbiti@gmail.com', name: 'Sri B. Seshu Kumar', role: 'chairman', role_display: 'Chairman', is_active: true, is_email_verified: true, is_locked: false, created_at: new Date() },
      { id: 'f8d1e2a3-0000-4000-a000-000000000001', email: 'bobbitinagaseshukumar@gmail.com', name: 'Dr. Anand Sharma', role: 'principal', role_display: 'Principal', is_active: true, is_email_verified: true, is_locked: false, created_at: new Date() },
      { id: 'f8d1e2a3-0000-4000-a000-000000000004', email: 'faculty@collegeportal.edu', name: 'Prof. Meenakshi Rao', role: 'faculty', role_display: 'Faculty Member', is_active: true, is_email_verified: true, is_locked: false, created_at: new Date() },
      { id: 'f8d1e2a3-0000-4000-a000-000000000002', email: 'student@collegeportal.edu', name: 'Rahul Varma', student_id: 'STU-2026-001', role: 'student', role_display: 'Student', is_active: true, is_email_verified: true, is_locked: false, created_at: new Date() },
      { id: 'f8d1e2a3-0000-4000-a000-000000000003', email: 'parent@collegeportal.edu', name: 'Suresh Varma', role: 'parent', role_display: 'Parent / Guardian', is_active: true, is_email_verified: true, is_locked: false, created_at: new Date() },
    ];

    return {
      accounts: mockAccounts,
      pagination: { page: 1, limit: 20, total: mockAccounts.length, totalPages: 1 },
    };
  }

  /**
   * 3. Lock User Account
   */
  static async lockAccount(userId, { reason, actor }) {
    if (db.pool) {
      await db.query(`UPDATE users SET is_locked = TRUE, session_invalidated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId]);
      await db.query(`UPDATE user_tokens SET is_revoked = TRUE WHERE user_id = $1`, [userId]).catch(() => {});
      cache.del(`auth_user_${userId}`);
    }
    await this.logAdminAudit({
      actorId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'ACCOUNT_LOCKED',
      entityType: 'USER',
      entityId: userId,
      reason: reason || 'Administrative lock',
    });
    return { success: true, message: 'Account locked successfully.' };
  }

  /**
   * 4. Unlock User Account
   */
  static async unlockAccount(userId, { actor }) {
    if (db.pool) {
      await db.query(`UPDATE users SET is_locked = FALSE, locked_until = NULL, failed_login_attempts = 0 WHERE id = $1`, [userId]);
      cache.del(`auth_user_${userId}`);
    }
    await this.logAdminAudit({
      actorId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'ACCOUNT_UNLOCKED',
      entityType: 'USER',
      entityId: userId,
    });
    return { success: true, message: 'Account unlocked successfully.' };
  }

  /**
   * 5. Suspend User Account
   */
  static async suspendAccount(userId, { reason, actor }) {
    if (db.pool) {
      await db.query(`UPDATE users SET is_active = FALSE, session_invalidated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId]);
      await db.query(`UPDATE user_tokens SET is_revoked = TRUE WHERE user_id = $1`, [userId]).catch(() => {});
      cache.del(`auth_user_${userId}`);
    }
    await this.logAdminAudit({
      actorId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'ACCOUNT_SUSPENDED',
      entityType: 'USER',
      entityId: userId,
      reason,
    });
    return { success: true, message: 'Account suspended successfully.' };
  }

  /**
   * 6. Reactivate User Account
   */
  static async reactivateAccount(userId, { actor }) {
    if (db.pool) {
      await db.query(`UPDATE users SET is_active = TRUE WHERE id = $1`, [userId]);
      cache.del(`auth_user_${userId}`);
    }
    await this.logAdminAudit({
      actorId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'ACCOUNT_REACTIVATED',
      entityType: 'USER',
      entityId: userId,
    });
    return { success: true, message: 'Account reactivated successfully.' };
  }

  /**
   * 7. Trigger Administrative Password Reset Email
   */
  static async sendPasswordReset(userId, { actor, ipAddress }) {
    let email = null;
    let name = 'User';

    if (db.pool) {
      const res = await db.query(`SELECT email, username FROM users WHERE id = $1`, [userId]);
      if (res.rows.length > 0) {
        email = res.rows[0].email;
        name = res.rows[0].username || res.rows[0].email;
      }
    } else {
      email = 'student@collegeportal.edu';
    }

    if (!email) throw ApiError.notFound('User not found.');

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHashed = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    if (db.pool) {
      await db.query(`UPDATE password_reset_tokens SET is_used = TRUE WHERE user_id = $1`, [userId]);
      await db.query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, ip_address)
         VALUES ($1, $2, $3, $4)`,
        [userId, tokenHashed, expiresAt, ipAddress || null]
      );
    }

    const resetUrl = `${env.FRONTEND_URL || 'https://inter-i-ii.vercel.app'}/reset-password?token=${rawToken}`;

    await sendTransactionalEmail({
      to: email,
      subject: 'Apex College Portal — Administrator-Initiated Password Reset',
      senderName: 'Apex College Principal Desk',
      htmlContent: `
        <div style="font-family: sans-serif; padding: 24px; max-width: 600px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 8px;">
          <h2 style="color: #1E3A8A; margin-top: 0;">Password Reset Dispatched</h2>
          <p>An administrator has initiated a password reset for your account (<strong>${email}</strong>).</p>
          <div style="margin: 28px 0; text-align: center;">
            <a href="${resetUrl}" style="background: #2563EB; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; display: inline-block;">
              Create New Password
            </a>
          </div>
          <p style="font-size: 14px; color: #64748B;">For security, administrators cannot see your password. You will set a new password yourself through the link above.</p>
          <p style="font-size: 12px; color: #94A3B8; margin-top: 24px;">Apex Intermediate & Degree College • Central Command</p>
        </div>
      `,
    });

    await this.logAdminAudit({
      actorId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'ADMIN_TRIGGERED_PASSWORD_RESET',
      entityType: 'USER',
      entityId: userId,
    });

    return { success: true, message: `Password reset link sent to ${email}.` };
  }

  /**
   * 8. Force Password Reset on Next Login
   */
  static async forcePasswordReset(userId, { actor }) {
    if (db.pool) {
      await db.query(`UPDATE users SET force_password_reset = TRUE, session_invalidated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId]);
      await db.query(`UPDATE user_tokens SET is_revoked = TRUE WHERE user_id = $1`, [userId]);
      cache.del(`auth_user_${userId}`);
    }
    await this.logAdminAudit({
      actorId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'FORCE_PASSWORD_RESET_FLAGGED',
      entityType: 'USER',
      entityId: userId,
    });
    return { success: true, message: 'User will be required to update their password at next login.' };
  }

  /**
   * 9. Revoke All Active Sessions
   */
  static async revokeSessions(userId, { actor }) {
    if (db.pool) {
      await db.query(`UPDATE users SET session_invalidated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId]);
      await db.query(`UPDATE user_tokens SET is_revoked = TRUE WHERE user_id = $1`, [userId]);
      cache.del(`auth_user_${userId}`);
    }
    await this.logAdminAudit({
      actorId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'SESSIONS_REVOKED',
      entityType: 'USER',
      entityId: userId,
    });
    return { success: true, message: 'All active login sessions revoked successfully.' };
  }

  /**
   * 10. Change Account Email Workflow
   */
  static async changeUserEmail(userId, { newEmail, adminReason, actor }) {
    if (!newEmail || !newEmail.includes('@')) {
      throw ApiError.badRequest('A valid new email address is required.');
    }

    const cleanNew = newEmail.toLowerCase().trim();

    if (db.pool) {
      // Check if email already taken
      const exists = await db.query(`SELECT id FROM users WHERE email = $1 AND id != $2`, [cleanNew, userId]);
      if (exists.rows.length > 0) {
        throw ApiError.badRequest('This email address is already assigned to another user account.');
      }

      const userRes = await db.query(`SELECT email FROM users WHERE id = $1`, [userId]);
      const oldEmail = userRes.rows[0]?.email || 'unknown';

      // Update email in users table and require re-verification
      await db.query(
        `UPDATE users SET email = $1, is_email_verified = FALSE WHERE id = $2`,
        [cleanNew, userId]
      );

      // Record in change requests
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHashed = hashToken(token);
      await db.query(
        `INSERT INTO user_email_change_requests (user_id, old_email, new_email, token_hash, requested_by, admin_reason, status, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, 'verified', NOW() + INTERVAL '24 hours')`,
        [userId, oldEmail, cleanNew, tokenHashed, actor?.userId || null, adminReason || 'Administrative update']
      );

      await this.logAdminAudit({
        actorId: actor?.userId,
        actorName: actor?.name,
        actorRole: actor?.role,
        action: 'EMAIL_CHANGED_BY_ADMIN',
        entityType: 'USER',
        entityId: userId,
        previousState: { email: oldEmail },
        newState: { email: cleanNew },
        reason: adminReason,
      });
    }

    return {
      success: true,
      message: `User email address successfully updated to ${cleanNew}.`,
    };
  }

  /**
   * 11. Get College Website Settings (from Database)
   */
  static async getCollegeSettings() {
    const cached = cache.get('settings:college');
    if (cached) return cached;

    let settings = {
      collegeName: 'Apex Intermediate & Degree College',
      tagline: 'Excellence in Intermediate & Higher Secondary Education',
      code: '24018',
      logoUrl: '',
      faviconUrl: '',
      address: 'Educational Enclave, Main Road, Vijayawada, Andhra Pradesh — 520001',
      phone: '+91 (0866) 247-8901',
      altPhone: '+91 98765-43211',
      admissionPhone: '+91 98765-43210',
      email: 'info@apexcollege.edu.in',
      admissionEmail: 'admissions@apexcollege.edu.in',
      supportEmail: 'support@apexcollege.edu.in',
      officeHours: 'Monday – Saturday: 9:00 AM – 5:00 PM IST',
      heroTitle: 'Nurturing Future Leaders with Academic Excellence',
      heroSubtitle: 'Admissions open for Academic Year 2026–27. Premier coaching for IIT-JEE, NEET-UG, and State Board Excellence.',
      heroCtaText: 'Explore Academic Programs',
      heroImageUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1600&auto=format&fit=crop&q=80',
      aboutText: 'Apex Intermediate & Degree College is dedicated to transformative education, state-of-the-art laboratory infrastructure, and holistic student growth.',
      visionText: 'To emerge as a national benchmark in intermediate higher secondary education, fostering scientific curiosity and exemplary ethical integrity.',
      missionText: 'Delivering comprehensive curriculum with rigorous problem-solving pedagogy, world-class laboratory exposure, and individual mentorship.',
      socialLinks: {
        instagram: 'https://instagram.com/apexcollege',
        facebook: 'https://facebook.com/apexcollege',
        linkedin: 'https://linkedin.com/company/apexcollege',
        youtube: 'https://youtube.com/apexcollege',
      },
      admissionsOpen: true,
      admissionDeadline: '2026-07-31',
      admissionFee: 500,
      chairmanName: 'Sri B. Seshu Kumar',
      chairmanMessage: 'Education is the most powerful catalyst for individual and societal transformation. We welcome you to Apex College.',
      chairmanPhotoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
      principalName: 'Dr. Anand Sharma',
      principalMessage: 'Welcome to our campus, where every learner is guided towards their highest academic aspirations.',
      principalPhotoUrl: '',
    };

    if (db.pool) {
      try {
        const res = await db.query(`SELECT * FROM college_settings ORDER BY id ASC LIMIT 1`);
        if (res.rows.length > 0) {
          const row = res.rows[0];
          settings = {
            id: row.id,
            collegeName: row.college_name || settings.collegeName,
            tagline: row.tagline || settings.tagline,
            code: row.code || settings.code,
            logoUrl: row.logo_url || settings.logoUrl,
            faviconUrl: row.favicon_url || settings.faviconUrl,
            address: row.address || settings.address,
            phone: row.phone || settings.phone,
            altPhone: row.alt_phone || settings.altPhone,
            admissionPhone: row.admission_phone || settings.admissionPhone,
            email: row.email || settings.email,
            admissionEmail: row.admission_email || settings.admissionEmail,
            supportEmail: row.support_email || settings.supportEmail,
            officeHours: row.office_hours || settings.officeHours,
            heroTitle: row.hero_title || settings.heroTitle,
            heroSubtitle: row.hero_subtitle || settings.heroSubtitle,
            heroCtaText: row.hero_cta_text || settings.heroCtaText,
            heroImageUrl: row.hero_image_url || settings.heroImageUrl,
            aboutText: row.about_text || settings.aboutText,
            visionText: row.vision_text || settings.visionText,
            missionText: row.mission_text || settings.missionText,
            socialLinks: row.social_links || settings.socialLinks,
            admissionsOpen: row.admissions_open !== false,
            admissionDeadline: row.admission_deadline || settings.admissionDeadline,
            admissionFee: parseFloat(row.admission_fee) || 500,
            chairmanName: row.chairman_name || settings.chairmanName,
            chairmanMessage: row.chairman_message || settings.chairmanMessage,
            chairmanPhotoUrl: row.chairman_photo_url || settings.chairmanPhotoUrl,
            principalName: row.principal_name || settings.principalName,
            principalMessage: row.principal_message || settings.principalMessage,
            principalPhotoUrl: row.principal_photo_url || settings.principalPhotoUrl,
            primaryColor: row.primary_color || '#183B56',
            secondaryColor: row.secondary_color || '#0F1E33',
            accentColor: row.accent_color || '#2563EB',
            fontFamily: row.font_family || 'Inter',
            footerText: row.footer_text || 'All institutional rights reserved.',
            accreditationText: row.accreditation_text || 'Affiliated with Board of Intermediate Education (Code: 24018) • ISO 9001:2015',
            estdYear: row.estd_year || '1998',
            showToppersOnHomepage: row.show_toppers_on_homepage !== false,
            heroVideoUrl: row.hero_video_url || '',
          };
        }
      } catch (err) {}
    }

    cache.set('settings:college', settings, 30_000);
    return settings;
  }

  /**
   * 12. Update College Website Settings (Persists directly to Database!)
   */
  static async updateCollegeSettings(payload, { actor, ipAddress }) {
    if (!payload.collegeName) {
      throw ApiError.badRequest('College name cannot be empty.');
    }

    if (db.pool) {
      // Get previous state for audit log
      const prevRes = await db.query(`SELECT * FROM college_settings ORDER BY id ASC LIMIT 1`);
      const previousState = prevRes.rows[0] || {};

      const query = `
        UPDATE college_settings
        SET
          college_name = $1,
          tagline = $2,
          code = $3,
          logo_url = $4,
          favicon_url = $5,
          address = $6,
          phone = $7,
          alt_phone = $8,
          admission_phone = $9,
          email = $10,
          admission_email = $11,
          support_email = $12,
          office_hours = $13,
          hero_title = $14,
          hero_subtitle = $15,
          hero_cta_text = $16,
          hero_image_url = $17,
          about_text = $18,
          vision_text = $19,
          mission_text = $20,
          social_links = $21,
          admissions_open = $22,
          admission_deadline = $23,
          admission_fee = $24,
          chairman_name = $25,
          chairman_message = $26,
          chairman_photo_url = $27,
          principal_name = $28,
          principal_message = $29,
          principal_photo_url = $30,
          primary_color = $31,
          secondary_color = $32,
          accent_color = $33,
          font_family = $34,
          footer_text = $35,
          accreditation_text = $36,
          estd_year = $37,
          show_toppers_on_homepage = $38,
          hero_video_url = $39,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = (SELECT id FROM college_settings ORDER BY id ASC LIMIT 1)
        RETURNING *;
      `;

      const values = [
        payload.collegeName,
        payload.tagline || 'Excellence in Intermediate & Higher Secondary Education',
        payload.code || '24018',
        payload.logoUrl || null,
        payload.faviconUrl || null,
        payload.address,
        payload.phone,
        payload.altPhone || null,
        payload.admissionPhone || null,
        payload.email,
        payload.admissionEmail || null,
        payload.supportEmail || null,
        payload.officeHours || 'Monday – Saturday: 9:00 AM – 5:00 PM IST',
        payload.heroTitle || 'Nurturing Future Leaders with Academic Excellence',
        payload.heroSubtitle || 'Admissions open for Academic Year 2026–27.',
        payload.heroCtaText || 'Explore Academic Programs',
        payload.heroImageUrl || null,
        payload.aboutText || null,
        payload.visionText || null,
        payload.missionText || null,
        JSON.stringify(payload.socialLinks || {}),
        payload.admissionsOpen !== false,
        payload.admissionDeadline || null,
        payload.admissionFee || 500,
        payload.chairmanName || 'Sri B. Seshu Kumar',
        payload.chairmanMessage || 'Our vision is to provide unparalleled education and character development.',
        payload.chairmanPhotoUrl || null,
        payload.principalName || 'Dr. Anand Sharma',
        payload.principalMessage || null,
        payload.principalPhotoUrl || null,
        payload.primaryColor || '#183B56',
        payload.secondaryColor || '#0F1E33',
        payload.accentColor || '#2563EB',
        payload.fontFamily || 'Inter',
        payload.footerText || 'All institutional rights reserved.',
        payload.accreditationText || 'Affiliated with Board of Intermediate Education (Code: 24018) • ISO 9001:2015',
        payload.estdYear || '1998',
        payload.showToppersOnHomepage !== false,
        payload.heroVideoUrl || null,
      ];

      const updateRes = await db.query(query, values);
      cache.invalidatePrefix('settings:');
      cache.invalidatePrefix('public:');

      await this.logAdminAudit({
        actorId: actor?.userId,
        actorName: actor?.name,
        actorRole: actor?.role,
        action: 'COLLEGE_SETTINGS_UPDATED',
        entityType: 'COLLEGE_SETTINGS',
        entityId: '1',
        previousState,
        newState: updateRes.rows[0],
        reason: payload.updateReason || 'Settings updated via Super Admin Control Panel',
        ipAddress,
      });

      return {
        success: true,
        message: 'College information and website settings successfully updated and saved to database.',
        data: updateRes.rows[0],
      };
    }

    return {
      success: true,
      message: 'College information updated in standalone mode.',
      data: payload,
    };
  }

  /**
   * 13. College Reviews Moderation
   */
  static async listReviews({ status, page = 1, limit = 20 }) {
    if (db.pool) {
      let where = [];
      let params = [];
      if (status && status !== 'all') {
        where.push(`status = $1`);
        params.push(status);
      }
      const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
      const res = await db.query(`SELECT * FROM college_reviews ${whereClause} ORDER BY created_at DESC`, params);
      return res.rows;
    }

    return [
      { id: '1', author_name: 'P. Sai Teja', affiliation_type: 'student', rating: 5, review_text: 'The faculty guidance for IIT-JEE in MPC stream is unmatched. Daily problem-solving sessions helped me secure top rank.', branch: 'MPC', status: 'approved', created_at: new Date() },
      { id: '2', author_name: 'K. Lakshmi Narayana', affiliation_type: 'parent', rating: 5, review_text: 'As a parent, I am deeply impressed by the disciplined environment, hostel facilities, and regular progress reports.', branch: 'BiPC', status: 'approved', created_at: new Date() },
    ];
  }

  static async moderateReview(reviewId, { action, adminResponse, actor }) {
    const validActions = ['approved', 'rejected', 'hidden'];
    if (!validActions.includes(action)) {
      throw ApiError.badRequest(`Invalid action. Allowed: ${validActions.join(', ')}`);
    }

    if (db.pool) {
      await db.query(
        `UPDATE college_reviews
         SET status = $1, admin_response = COALESCE($2, admin_response), moderated_by = $3, moderated_at = CURRENT_TIMESTAMP
         WHERE id = $4`,
        [action, adminResponse || null, actor?.userId || null, reviewId]
      );
    }

    await this.logAdminAudit({
      actorId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: `REVIEW_${action.toUpperCase()}`,
      entityType: 'REVIEW',
      entityId: reviewId,
    });

    return { success: true, message: `Review marked as ${action}.` };
  }

  static async submitReview(payload) {
    if (!payload.authorName || !payload.reviewText || !payload.rating) {
      throw ApiError.badRequest('Author name, rating (1-5), and review text are required.');
    }

    if (db.pool) {
      const res = await db.query(
        `INSERT INTO college_reviews (author_name, affiliation_type, rating, review_text, branch, status)
         VALUES ($1, $2, $3, $4, $5, 'pending')
         RETURNING *`,
        [payload.authorName, payload.affiliationType || 'student', payload.rating, payload.reviewText, payload.branch || 'General']
      );
      return res.rows[0];
    }
    return payload;
  }

  /**
   * 14. Audit Logs View
   */
  static async getAuditLogs({ limit = 50 }) {
    if (db.pool) {
      const res = await db.query(`SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT $1`, [parseInt(limit, 10)]);
      return res.rows;
    }
    return [];
  }
}

export default SuperadminService;
