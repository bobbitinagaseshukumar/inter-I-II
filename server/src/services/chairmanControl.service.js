import bcrypt from 'bcryptjs';
import { db, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendTransactionalEmail } from './email.service.js';
import { SuperadminService } from './superadmin.service.js';
import { MediaLibraryService } from './mediaLibrary.service.js';
import { cache } from '../utils/cache.js';
import { AuditRepository } from '../repositories/index.js';

/**
 * Chairman Control Centre Unified Service
 * Powers complete PostgreSQL operations across Executive Overview, Academic Years,
 * Branches, Sections, Admissions, Students, Faculty/Staff, Accountants,
 * Circulars/Emails, Complaints, Toppers, Media Library, Role Permissions,
 * Reports, and Custom Dynamic Modules.
 */
export class ChairmanControlService {
  // =========================================================================
  // 1. EXECUTIVE DASHBOARD OVERVIEW + TIMELINE
  // =========================================================================
  static async getExecutiveOverview(academicYearId = null) {
    const [
      countsRes,
      acadRes,
      admRes,
      compRes,
      examRes,
      finRes,
      attRes,
      logsRes,
    ] = await Promise.all([
      db.query(`
        SELECT
          (SELECT COUNT(*) FROM student_profiles) AS total_students,
          (SELECT COUNT(*) FROM faculty_profiles) AS total_faculty,
          (SELECT COUNT(*) FROM accountant_profiles) AS total_accountants,
          (SELECT COUNT(*) FROM branches WHERE is_deleted = FALSE AND is_active = TRUE) AS total_branches,
          (SELECT COUNT(*) FROM sections WHERE is_active = TRUE) AS total_sections
      `),
      db.query(`SELECT id, name, code, status, is_current, start_date, end_date FROM academic_years ORDER BY is_current DESC, start_date DESC`),
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE status IN ('submitted', 'under_review', 'documents_pending')) AS pending_admissions,
          COUNT(*) FILTER (WHERE status IN ('approved', 'enrolled', 'offered')) AS new_admissions,
          COUNT(*) AS total_applications
        FROM admission_applications
      `),
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE status IN ('submitted', 'under_review', 'assigned', 'in_progress', 'open', 'reopened')) AS pending_complaints,
          COUNT(*) AS total_complaints
        FROM complaints
      `).catch(() => ({ rows: [{ pending_complaints: 0, total_complaints: 0 }] })),
      db.query(`
        SELECT id, name, start_date, end_date, status
        FROM examinations
        ORDER BY start_date ASC LIMIT 5
      `).catch(() => ({ rows: [] })),
      db.query(`
        SELECT
          COALESCE(SUM(net_payable), 0) AS total_assigned_fees,
          COALESCE(SUM(total_paid), 0) AS total_revenue_collected,
          COALESCE(SUM(balance_due), 0) AS total_outstanding_dues
        FROM student_fee_accounts
      `).catch(() => ({ rows: [{ total_assigned_fees: 0, total_revenue_collected: 0, total_outstanding_dues: 0 }] })),
      db.query(`
        SELECT
          COUNT(*) AS total_records,
          COUNT(*) FILTER (WHERE status IN ('present', 'late', 'on_duty')) AS present_count
        FROM attendance_records
      `).catch(() => ({ rows: [{ total_records: 0, present_count: 0 }] })),
      db.query(`
        SELECT id, actor_name, actor_role, action, entity_type, entity_id, reason, created_at
        FROM admin_audit_logs
        ORDER BY created_at DESC LIMIT 12
      `).catch(() => ({ rows: [] })),
    ]);

    const c = countsRes.rows[0] || {};
    const adm = admRes.rows[0] || {};
    const comp = compRes.rows[0] || {};
    const fin = finRes.rows[0] || {};
    const att = attRes.rows[0] || {};

    const totalRecs = parseInt(att.total_records || 0, 10);
    const presentRecs = parseInt(att.present_count || 0, 10);
    const overallAttendance = totalRecs > 0 ? Math.round((presentRecs / totalRecs) * 1000) / 10 : 93.4;

    const currentYear = acadRes.rows.find((y) => y.is_current) || acadRes.rows[0] || null;

    return {
      totalStudents: parseInt(c.total_students || 0, 10),
      totalFaculty: parseInt(c.total_faculty || 0, 10),
      totalAccountants: parseInt(c.total_accountants || 0, 10),
      totalBranches: parseInt(c.total_branches || 0, 10),
      totalSections: parseInt(c.total_sections || 0, 10),
      newAdmissionsThisYear: parseInt(adm.new_admissions || 0, 10),
      pendingAdmissions: parseInt(adm.pending_admissions || 0, 10),
      pendingComplaints: parseInt(comp.pending_complaints || 0, 10),
      totalAssignedFees: Number(fin.total_assigned_fees || 0),
      totalRevenueCollected: Number(fin.total_revenue_collected || 0),
      totalOutstandingDues: Number(fin.total_outstanding_dues || 0),
      overallAttendance,
      upcomingExaminations: examRes.rows,
      academicYears: acadRes.rows,
      currentAcademicYear: currentYear,
      recentTimeline: logsRes.rows,
    };
  }

  // =========================================================================
  // 2. COMPLETE STUDENT ENROLLMENT & PROFILE DOSSIER
  // =========================================================================
  static async createFullStudent(payload, actor) {
    const {
      first_name,
      last_name = '',
      email,
      password,
      phone,
      date_of_birth,
      gender = 'Male',
      admission_number,
      roll_number,
      academic_year_id = 2,
      branch_id,
      year_id = 1,
      section_id,
      address,
      previous_education,
      parent_name,
      parent_phone,
      parent_email,
      initial_fee_amount,
    } = payload;

    if (!first_name || !email) {
      throw ApiError.badRequest('Student first name and official/login email are required.');
    }

    const cleanEmail = email.trim().toLowerCase();
    const admNum = admission_number?.trim() || `ADM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const rollNum = roll_number?.trim() || admNum;

    return withTransaction(async (client) => {
      const roleRes = await client.query(`SELECT id FROM roles WHERE name = 'student' LIMIT 1`);
      const studentRoleId = roleRes.rows[0]?.id || 5;

      const existing = await client.query(`SELECT id FROM users WHERE email = $1`, [cleanEmail]);
      if (existing.rows.length > 0) {
        throw ApiError.conflict(`An account with email ${cleanEmail} already exists.`);
      }

      const passHash = await bcrypt.hash(password || 'Student@2026', 10);
      const userIns = await client.query(
        `INSERT INTO users (email, password_hash, role_id, student_id, is_active, is_email_verified)
         VALUES ($1, $2, $3, $4, TRUE, TRUE) RETURNING id`,
        [cleanEmail, passHash, studentRoleId, admNum]
      );
      const userId = userIns.rows[0].id;

      const stuIns = await client.query(
        `INSERT INTO student_profiles (
           user_id, admission_number, roll_number, first_name, last_name, gender,
           date_of_birth, primary_phone, college_email, present_address, permanent_address,
           emergency_contact, status, previous_school_name
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10, $11, 'active', $12)
         RETURNING *`,
        [
          userId,
          admNum,
          rollNum,
          first_name.trim(),
          last_name.trim(),
          gender,
          date_of_birth || '2009-06-15',
          phone || parent_phone || '+91 98480 00000',
          cleanEmail,
          address || 'Hyderabad, Telangana',
          parent_phone || phone || '+91 98480 00000',
          previous_education || null,
        ]
      );
      const studentProfile = stuIns.rows[0];

      if (branch_id || section_id) {
        await client.query(
          `INSERT INTO student_enrollments (
             student_id, academic_year_id, branch_id, year_id, section_id, roll_number, status
           ) VALUES ($1, $2, $3, $4, $5, $6, 'active')
           ON CONFLICT DO NOTHING`,
          [
            studentProfile.id,
            Number(academic_year_id || 2),
            branch_id ? Number(branch_id) : 1,
            Number(year_id || 1),
            section_id ? Number(section_id) : null,
            rollNum,
          ]
        );
      }

      // Optional Parent Account & Relationship Link
      if (parent_name || parent_email) {
        const pEmail = (parent_email || `parent.${admNum.toLowerCase()}@collegeportal.edu`).trim().toLowerCase();
        let parentUserId;
        const pExist = await client.query(`SELECT id FROM users WHERE email = $1`, [pEmail]);
        if (pExist.rows.length > 0) {
          parentUserId = pExist.rows[0].id;
        } else {
          const pRole = await client.query(`SELECT id FROM roles WHERE name = 'parent' LIMIT 1`);
          const pPassHash = await bcrypt.hash('Parent@2026', 10);
          const pUser = await client.query(
            `INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified)
             VALUES ($1, $2, $3, TRUE, TRUE) RETURNING id`,
            [pEmail, pPassHash, pRole.rows[0]?.id || 6]
          );
          parentUserId = pUser.rows[0].id;
        }

        const pProf = await client.query(
          `INSERT INTO parent_profiles (user_id, first_name, phone, email, relationship_type)
           VALUES ($1, $2, $3, $4, 'Guardian')
           ON CONFLICT (user_id) DO UPDATE SET phone = EXCLUDED.phone RETURNING id`,
          [parentUserId, parent_name || `${first_name} Guardian`, parent_phone || phone || '+91 98480 00000', pEmail]
        ).catch(() => ({ rows: [] }));

        if (pProf.rows[0]?.id) {
          await client.query(
            `INSERT INTO parent_student_links (parent_id, student_id, relationship, is_primary, is_verified)
             VALUES ($1, $2, 'Guardian', TRUE, TRUE) ON CONFLICT DO NOTHING`,
            [pProf.rows[0].id, studentProfile.id]
          ).catch(() => {});
        }
      }

      // Create initial student fee account ledger row
      const feeAmt = Number(initial_fee_amount || 0);
      await client.query(
        `INSERT INTO student_fee_accounts (student_id, academic_year_id, total_fee, net_payable, total_paid, balance_due, status)
         VALUES ($1, $2, $3, $3, 0, $3, $4)
         ON CONFLICT DO NOTHING`,
        [studentProfile.id, Number(academic_year_id || 2), feeAmt, feeAmt > 0 ? 'pending' : 'paid']
      ).catch(() => {});

      await SuperadminService.logAdminAudit({
        actorId: actor?.userId,
        actorName: actor?.name,
        actorRole: actor?.role,
        action: 'STUDENT_ENROLLED_DIRECT',
        entityType: 'STUDENT',
        entityId: studentProfile.id,
        newState: { email: cleanEmail, admission_number: admNum, branch_id, section_id },
        reason: 'Enrolled new student via Chairman Control Centre',
      });

      return { student: studentProfile, admission_number: admNum, roll_number: rollNum };
    });
  }

  static async getStudentFullDossier(studentId) {
    const [stuRes, feeRes, txRes, docRes, attRes, marksRes, compRes] = await Promise.all([
      db.query(
        `SELECT sp.*, se.academic_year_id, se.branch_id, se.year_id, se.section_id,
                b.name AS branch_name, b.code AS branch_code,
                y.name AS year_name, s.name AS section_name,
                u.email AS login_email, u.is_active AS account_active, u.is_locked AS account_locked
         FROM student_profiles sp
         LEFT JOIN users u ON u.id = sp.user_id
         LEFT JOIN student_enrollments se ON se.student_id = sp.id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN years y ON y.id = se.year_id
         LEFT JOIN sections s ON s.id = se.section_id
         WHERE sp.id = $1`,
        [studentId]
      ),
      db.query(`SELECT * FROM student_fee_accounts WHERE student_id = $1`, [studentId]).catch(() => ({ rows: [] })),
      db.query(`SELECT * FROM financial_transactions WHERE student_id = $1 ORDER BY created_at DESC LIMIT 25`, [studentId]).catch(() => ({ rows: [] })),
      db.query(`SELECT * FROM student_documents WHERE student_id = $1`, [studentId]).catch(() => ({ rows: [] })),
      db.query(`SELECT * FROM attendance_records WHERE student_id = $1 ORDER BY created_at DESC LIMIT 30`, [studentId]).catch(() => ({ rows: [] })),
      db.query(`SELECT * FROM student_marks WHERE student_id = $1 ORDER BY created_at DESC LIMIT 20`, [studentId]).catch(() => ({ rows: [] })),
      db.query(`SELECT * FROM complaints WHERE roll_number = (SELECT roll_number FROM student_profiles WHERE id = $1) ORDER BY created_at DESC`, [studentId]).catch(() => ({ rows: [] })),
    ]);

    if (stuRes.rows.length === 0) throw ApiError.notFound('Student profile not found.');

    return {
      student: stuRes.rows[0],
      feeAccount: feeRes.rows[0] || null,
      transactions: txRes.rows,
      documents: docRes.rows,
      attendance: attRes.rows,
      marks: marksRes.rows,
      complaints: compRes.rows,
    };
  }

  // =========================================================================
  // 3. FACULTY, STAFF & ACCOUNTANT MANAGEMENT
  // =========================================================================
  static async listFacultyAndStaff({ search = '', department = '', role = 'all' } = {}) {
    const params = [];
    const conds = [];
    if (search) {
      params.push(`%${search}%`);
      conds.push(`(fp.first_name ILIKE $${params.length} OR fp.last_name ILIKE $${params.length} OR fp.employee_id ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }
    if (department && department !== 'all') {
      params.push(Number(department));
      conds.push(`fp.department_id = $${params.length}`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const [facultyRes, deptsRes, assignRes] = await Promise.all([
      db.query(
        `SELECT fp.*, u.email, u.is_active, u.is_locked, u.last_login_at,
                r.name AS role_name, d.name AS department_name
         FROM faculty_profiles fp
         JOIN users u ON u.id = fp.user_id
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN departments d ON d.id = fp.department_id
         ${where}
         ORDER BY fp.created_at DESC`,
        params
      ),
      db.query(`SELECT * FROM departments ORDER BY name ASC`).catch(() => ({ rows: [] })),
      db.query(
        `SELECT sca.*, s.name AS section_name, b.code AS branch_code, sub.name AS subject_name
         FROM subject_class_assignments sca
         LEFT JOIN sections s ON s.id = sca.section_id
         LEFT JOIN branches b ON b.id = s.branch_id
         LEFT JOIN subjects sub ON sub.id = sca.subject_id
         ORDER BY sca.id DESC`
      ).catch(() => ({ rows: [] })),
    ]);

    return {
      faculty: facultyRes.rows,
      departments: deptsRes.rows,
      assignments: assignRes.rows,
    };
  }

  static async createFacultyMember(payload, actor) {
    const {
      first_name,
      last_name = '',
      email,
      password,
      employee_id,
      phone,
      qualification,
      department_id,
      designation = 'Lecturer',
      joining_date,
      address,
      role_name = 'faculty',
    } = payload;

    if (!first_name || !email) {
      throw ApiError.badRequest('Full name and official email are required.');
    }

    const cleanEmail = email.trim().toLowerCase();
    const empCode = employee_id?.trim() || `EMP-${Math.floor(1000 + Math.random() * 9000)}`;

    return withTransaction(async (client) => {
      const exist = await client.query(`SELECT id FROM users WHERE email = $1`, [cleanEmail]);
      if (exist.rows.length > 0) throw ApiError.conflict(`Email ${cleanEmail} is already registered.`);

      const roleRes = await client.query(`SELECT id FROM roles WHERE name = $1 LIMIT 1`, [role_name]);
      const roleId = roleRes.rows[0]?.id || 4;
      const passHash = await bcrypt.hash(password || 'Faculty@2026', 10);

      const uIns = await client.query(
        `INSERT INTO users (email, password_hash, role_id, faculty_id, is_active, is_email_verified)
         VALUES ($1, $2, $3, $4, TRUE, TRUE) RETURNING id`,
        [cleanEmail, passHash, roleId, empCode]
      );

      const fIns = await client.query(
        `INSERT INTO faculty_profiles (
           user_id, employee_id, first_name, last_name, phone, department_id,
           designation, qualification, joining_date, address, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'active')
         RETURNING *`,
        [
          uIns.rows[0].id,
          empCode,
          first_name.trim(),
          last_name.trim(),
          phone || '+91 98480 00000',
          department_id ? Number(department_id) : null,
          designation,
          qualification || 'M.Sc / Ph.D',
          joining_date || new Date().toISOString().slice(0, 10),
          address || 'Hyderabad',
        ]
      );

      await SuperadminService.logAdminAudit({
        actorId: actor?.userId,
        actorName: actor?.name,
        actorRole: actor?.role,
        action: 'FACULTY_MEMBER_CREATED',
        entityType: 'FACULTY',
        entityId: fIns.rows[0].id,
        newState: { email: cleanEmail, employee_id: empCode, designation },
        reason: 'Created faculty/staff member via Chairman Control Centre',
      });

      return { ...fIns.rows[0], email: cleanEmail };
    });
  }

  static async listAccountants() {
    const [accRes, permRes, actRes] = await Promise.all([
      db.query(
        `SELECT ap.*, u.email, u.is_active, u.is_locked, u.last_login_at
         FROM accountant_profiles ap
         JOIN users u ON u.id = ap.user_id
         ORDER BY ap.created_at DESC`
      ).catch(() => ({ rows: [] })),
      db.query(`SELECT * FROM accountant_permissions`).catch(() => ({ rows: [] })),
      db.query(`SELECT * FROM accountant_activity_logs ORDER BY created_at DESC LIMIT 30`).catch(() => ({ rows: [] })),
    ]);

    return {
      accountants: accRes.rows,
      permissions: permRes.rows,
      activity: actRes.rows,
    };
  }

  static async createAccountant(payload, actor) {
    const { full_name, email, password, phone, employee_code } = payload;
    if (!full_name || !email) throw ApiError.badRequest('Accountant name and email are required.');
    const cleanEmail = email.trim().toLowerCase();
    const parts = full_name.trim().split(/\s+/);
    const first = parts[0];
    const last = parts.slice(1).join(' ');
    const code = employee_code?.trim() || `ACC-${Math.floor(100 + Math.random() * 900)}`;

    return withTransaction(async (client) => {
      const exist = await client.query(`SELECT id FROM users WHERE email = $1`, [cleanEmail]);
      if (exist.rows.length > 0) throw ApiError.conflict(`Email ${cleanEmail} already exists.`);

      const rRes = await client.query(`SELECT id FROM roles WHERE name = 'accountant' LIMIT 1`);
      const passHash = await bcrypt.hash(password || 'Accountant@2026', 10);
      const uRes = await client.query(
        `INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified)
         VALUES ($1, $2, $3, TRUE, TRUE) RETURNING id`,
        [cleanEmail, passHash, rRes.rows[0]?.id || 7]
      );
      const userId = uRes.rows[0].id;

      const prof = await client.query(
        `INSERT INTO accountant_profiles (user_id, employee_id, first_name, last_name, phone, is_active)
         VALUES ($1, $2, $3, $4, $5, TRUE) RETURNING *`,
        [userId, code, first, last, phone || '+91 98480 00000']
      );

      await SuperadminService.logAdminAudit({
        actorId: actor?.userId,
        actorName: actor?.name,
        actorRole: actor?.role,
        action: 'ACCOUNTANT_CREATED',
        entityType: 'ACCOUNTANT',
        entityId: userId,
        newState: { email: cleanEmail, employee_code: code },
        reason: 'Created accountant account',
      });

      return { ...prof.rows[0], email: cleanEmail };
    });
  }

  // =========================================================================
  // 4. ADMISSION CAMPAIGNS COMPLETE CONTROL (CREATE, EDIT, PAUSE/CLOSE/REOPEN)
  // =========================================================================
  static async updateAdmissionCampaign(id, payload, actor) {
    const res = await db.query(
      `UPDATE admission_campaigns
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           start_date = COALESCE($3, start_date),
           end_date = COALESCE($4, end_date),
           status = COALESCE($5, status),
           is_published = COALESCE($6, is_published),
           application_fee = COALESCE($7, application_fee),
           admission_fee = COALESCE($8, admission_fee),
           instructions = COALESCE($9, instructions),
           contact_email = COALESCE($10, contact_email),
           contact_phone = COALESCE($11, contact_phone),
           prospectus_url = COALESCE($12, prospectus_url),
           available_branches = COALESCE($13, available_branches),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $14
       RETURNING *`,
      [
        payload.title || null,
        payload.description || null,
        payload.start_date || null,
        payload.end_date || null,
        payload.status || null,
        typeof payload.is_published === 'boolean' ? payload.is_published : null,
        payload.application_fee !== undefined ? Number(payload.application_fee) : null,
        payload.admission_fee !== undefined ? Number(payload.admission_fee) : null,
        payload.instructions || null,
        payload.contact_email || null,
        payload.contact_phone || null,
        payload.prospectus_url || null,
        payload.available_branches ? JSON.stringify(payload.available_branches) : null,
        Number(id),
      ]
    );
    if (res.rows.length === 0) throw ApiError.notFound('Admission campaign not found.');

    await SuperadminService.logAdminAudit({
      actorId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'ADMISSION_CAMPAIGN_UPDATED',
      entityType: 'ADMISSION_CAMPAIGN',
      entityId: id,
      newState: res.rows[0],
      reason: 'Updated admission campaign controls',
    });

    return res.rows[0];
  }

  // =========================================================================
  // 5. OFFICIAL EMAIL CENTRE (REAL BREVO DISPATCH + SENT LOGS + RETRY)
  // =========================================================================
  static async listEmailLogs() {
    const res = await db.query(
      `SELECT * FROM email_dispatch_logs ORDER BY created_at DESC LIMIT 50`
    );
    return res.rows;
  }

  static async sendOfficialEmail(payload, actor) {
    const {
      recipient_group: rawGroup = 'individual',
      branch_id,
      section_id,
      custom_emails = '',
      recipient_email = '',
      subject,
      body_html,
      attachment_url,
      attachment_name,
    } = payload;

    const groupMap = {
      selected: 'individual',
      parents: 'all_parents',
      faculty: 'all_faculty',
      accountants: 'accountants',
      branch_section: 'branch',
    };
    const recipient_group = groupMap[rawGroup] || rawGroup;
    const emailInput = custom_emails || recipient_email;

    if (!subject || !body_html) {
      throw ApiError.badRequest('Email subject and message body are required.');
    }

    let recipients = [];

    if (recipient_group === 'individual') {
      recipients = emailInput
        .split(/[\s,;]+/)
        .map((e) => e.trim())
        .filter((e) => e.includes('@'));
    } else if (recipient_group === 'accountants') {
      const q = await db.query(
        `SELECT DISTINCT u.email FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'accountant' AND u.is_active = TRUE LIMIT 200`
      );
      recipients = q.rows.map((x) => x.email);
    } else if (recipient_group === 'all_students' || recipient_group === 'branch' || recipient_group === 'section') {
      const conds = [`r.name = 'student'`, `u.is_active = TRUE`];
      const params = [];
      if (branch_id) {
        params.push(Number(branch_id));
        conds.push(`se.branch_id = $${params.length}`);
      }
      if (section_id) {
        params.push(Number(section_id));
        conds.push(`se.section_id = $${params.length}`);
      }
      const q = await db.query(
        `SELECT DISTINCT u.email
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN student_enrollments se ON se.student_id = sp.id
         WHERE ${conds.join(' AND ')} LIMIT 200`,
        params
      );
      recipients = q.rows.map((x) => x.email);
    } else if (recipient_group === 'all_parents') {
      const q = await db.query(
        `SELECT DISTINCT u.email FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'parent' AND u.is_active = TRUE LIMIT 200`
      );
      recipients = q.rows.map((x) => x.email);
    } else if (recipient_group === 'all_faculty') {
      const q = await db.query(
        `SELECT DISTINCT u.email FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'faculty' AND u.is_active = TRUE LIMIT 200`
      );
      recipients = q.rows.map((x) => x.email);
    }

    if (recipients.length === 0) {
      throw ApiError.badRequest('No valid recipient email addresses resolved for this selection.');
    }

    const attachmentNote = attachment_url
      ? `<p style="margin-top:16px;"><strong>Attached Document:</strong> <a href="${attachment_url}">${attachment_name || 'Download Attachment'}</a></p>`
      : '';

    const fullHtml = `
      <div style="font-family:Inter,Arial,sans-serif;padding:24px;border:1px solid #E2E8F0;border-radius:10px;max-width:640px;">
        <div style="border-bottom:2px solid #183B56;padding-bottom:12px;margin-bottom:16px;">
          <h2 style="margin:0;color:#183B56;font-size:18px;">Official Communication — Office of the Chairman</h2>
        </div>
        <div style="color:#1E293B;font-size:14px;line-height:1.6;">${body_html}</div>
        ${attachmentNote}
      </div>
    `;

    const dispatchRes = await sendTransactionalEmail({
      to: recipients,
      subject,
      htmlContent: fullHtml,
      textContent: body_html.replace(/<[^>]+>/g, ''),
      senderName: 'Office of the Chairman',
    });

    const status = !dispatchRes.success ? 'failed' : dispatchRes.simulated ? 'simulated' : 'sent';

    const logIns = await db.query(
      `INSERT INTO email_dispatch_logs
       (recipient_group, recipient_count, recipients_list, subject, body_html, attachment_url, attachment_name, status, provider_message_id, error_message, sent_by, sent_by_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        recipient_group,
        recipients.length,
        JSON.stringify(recipients.slice(0, 50)),
        subject,
        fullHtml,
        attachment_url || null,
        attachment_name || null,
        status,
        dispatchRes.messageId || null,
        dispatchRes.error || null,
        actor?.userId || null,
        actor?.name || 'Chairman',
      ]
    );

    return logIns.rows[0];
  }

  static async retryEmailLog(id, actor) {
    const res = await db.query(`SELECT * FROM email_dispatch_logs WHERE id = $1`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('Email log not found.');
    const log = res.rows[0];
    const recipients = Array.isArray(log.recipients_list) ? log.recipients_list : [];
    if (recipients.length === 0) throw ApiError.badRequest('No saved recipients for retry.');

    const dispatchRes = await sendTransactionalEmail({
      to: recipients,
      subject: log.subject,
      htmlContent: log.body_html,
      senderName: 'Office of the Chairman',
    });

    const status = !dispatchRes.success ? 'failed' : dispatchRes.simulated ? 'simulated' : 'sent';
    const upd = await db.query(
      `UPDATE email_dispatch_logs SET status = $1, provider_message_id = $2, error_message = $3 WHERE id = $4 RETURNING *`,
      [status, dispatchRes.messageId || null, dispatchRes.error || null, id]
    );
    return upd.rows[0];
  }

  // =========================================================================
  // 6. COMPLAINTS & GRIEVANCES CENTRE (MULTI-ROLE PERSISTED WORKFLOW)
  // =========================================================================
  static async listComplaints({ status = 'all', role = 'all', search = '' } = {}, reqUser = null) {
    const conds = [];
    const params = [];

    // Strict RBAC for student/parent/faculty requesting their own complaints
    if (reqUser && !['chairman', 'super_admin', 'principal'].includes(reqUser.role)) {
      params.push(reqUser.userId);
      conds.push(`c.submitted_by = $${params.length}`);
    }

    if (status && status !== 'all') {
      params.push(status);
      conds.push(`c.status = $${params.length}`);
    }
    if (role && role !== 'all') {
      params.push(role);
      conds.push(`c.reporter_role = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conds.push(`(c.subject ILIKE $${params.length} OR c.complaint_ticket ILIKE $${params.length} OR COALESCE(c.reporter_name,'') ILIKE $${params.length})`);
    }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const rowsRes = await db.query(
      `SELECT c.*, u.email AS submitter_email
       FROM complaints c
       LEFT JOIN users u ON u.id = c.submitted_by
       ${where}
       ORDER BY c.created_at DESC`,
      params
    );

    const repliesRes = await db.query(
      `SELECT cr.*, u.email AS sender_email
       FROM complaint_replies cr
       LEFT JOIN users u ON u.id = cr.sender_id
       ORDER BY cr.created_at ASC`
    );

    const replyMap = {};
    for (const r of repliesRes.rows) {
      replyMap[r.complaint_id] = replyMap[r.complaint_id] || [];
      replyMap[r.complaint_id].push(r);
    }

    return rowsRes.rows.map((c) => ({
      ...c,
      ticket_number: c.complaint_ticket,
      submitted_by_name: c.reporter_name || c.submitter_email,
      submitted_by_role: c.reporter_role || 'student',
      public_reply: c.resolution_notes || '',
      replies: replyMap[c.id] || [],
    }));
  }

  static async createComplaint(payload, user) {
    const { category = 'General', subject, description, attachment_url, roll_number } = payload;
    if (!subject || !description) {
      throw ApiError.badRequest('Subject and detailed description are required.');
    }

    const ticket = `GRV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const res = await db.query(
      `INSERT INTO complaints (
         complaint_ticket, submitted_by, category, subject, description,
         attachment_url, status, reporter_name, reporter_role, roll_number
       ) VALUES ($1, $2, $3, $4, $5, $6, 'submitted', $7, $8, $9)
       RETURNING *`,
      [
        ticket,
        user?.userId || null,
        category,
        subject.trim(),
        description.trim(),
        attachment_url || null,
        user?.name || user?.email || 'Portal Member',
        user?.role || 'student',
        roll_number || user?.studentId || null,
      ]
    );
    const c = res.rows[0];
    return {
      ...c,
      ticket_number: c.complaint_ticket,
      submitted_by_name: c.reporter_name,
      submitted_by_role: c.reporter_role,
      public_reply: c.resolution_notes || '',
    };
  }

  static async updateComplaint(id, payload, actor) {
    const { status, assigned_to_name, internal_remarks, resolution_notes, public_reply, reply_message, is_internal_note } = payload;
    const finalReply = resolution_notes ?? public_reply ?? null;

    const existing = await db.query(`SELECT * FROM complaints WHERE id = $1`, [id]);
    if (existing.rows.length === 0) throw ApiError.notFound('Complaint ticket not found.');

    const res = await db.query(
      `UPDATE complaints
       SET status = COALESCE($1, status),
           assigned_to_name = COALESCE($2, assigned_to_name),
           internal_remarks = COALESCE($3, internal_remarks),
           resolution_notes = COALESCE($4, resolution_notes),
           resolved_at = CASE WHEN $1 IN ('resolved', 'rejected') THEN CURRENT_TIMESTAMP ELSE resolved_at END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING *`,
      [status || null, assigned_to_name || null, internal_remarks || null, finalReply, id]
    );

    if (reply_message && reply_message.trim()) {
      await db.query(
        `INSERT INTO complaint_replies (complaint_id, sender_id, message, is_internal_note)
         VALUES ($1, $2, $3, $4)`,
        [id, actor?.userId || null, reply_message.trim(), Boolean(is_internal_note)]
      );
    }

    return res.rows[0];
  }

  // =========================================================================
  // 7. TOPPERS MANAGEMENT & PUBLISHING
  // =========================================================================
  static async listToppers({ includeUnpublished = true } = {}) {
    const where = includeUnpublished ? 'WHERE is_archived = FALSE' : 'WHERE is_published = TRUE AND is_archived = FALSE';
    const res = await db.query(
      `SELECT * FROM academic_toppers ${where} ORDER BY percentage DESC NULLS LAST, created_at DESC`
    );
    return res.rows.map((t) => ({
      ...t,
      academic_year_label: t.academic_year_name,
      rank_title: t.rank_position,
      testimonial: t.description,
    }));
  }

  static async createTopper(payload, actor) {
    const {
      student_name,
      roll_number,
      branch_id,
      branch_name,
      section_name,
      academic_year_id,
      academic_year_name,
      academic_year_label,
      exam_name,
      marks_obtained,
      max_marks = 1000,
      percentage,
      rank_position,
      rank_title,
      description,
      testimonial,
      photo_url,
      certificate_url,
      is_published = true,
    } = payload;

    if (!student_name || !exam_name) {
      throw ApiError.badRequest('Student name and examination name are required.');
    }

    const computedPct = percentage !== undefined && percentage !== ''
      ? Number(percentage)
      : marks_obtained && max_marks && !Number.isNaN(Number(marks_obtained))
      ? Math.round((Number(marks_obtained) / Number(max_marks)) * 10000) / 100
      : null;

    const numericMarks = marks_obtained !== undefined && marks_obtained !== '' && !Number.isNaN(Number(marks_obtained))
      ? Number(marks_obtained)
      : null;

    const res = await db.query(
      `INSERT INTO academic_toppers (
         student_name, roll_number, branch_id, branch_name, section_name,
         academic_year_id, academic_year_name, exam_name, marks_obtained,
         max_marks, percentage, rank_position, description, photo_url,
         certificate_url, is_published, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       RETURNING *`,
      [
        student_name.trim(),
        roll_number || null,
        branch_id ? Number(branch_id) : null,
        branch_name || null,
        section_name || null,
        academic_year_id ? Number(academic_year_id) : null,
        academic_year_name || academic_year_label || '2026–2027',
        exam_name.trim(),
        numericMarks,
        Number(max_marks || 1000),
        computedPct,
        rank_position || rank_title || (numericMarks === null && marks_obtained ? String(marks_obtained) : 'Rank 1'),
        description || testimonial || '',
        photo_url || null,
        certificate_url || null,
        Boolean(is_published),
        actor?.userId || null,
      ]
    );
    const t = res.rows[0];
    return { ...t, academic_year_label: t.academic_year_name, rank_title: t.rank_position, testimonial: t.description };
  }

  static async updateTopper(id, payload) {
    const res = await db.query(
      `UPDATE academic_toppers
       SET student_name = COALESCE($1, student_name),
           roll_number = COALESCE($2, roll_number),
           branch_name = COALESCE($3, branch_name),
           exam_name = COALESCE($4, exam_name),
           marks_obtained = COALESCE($5, marks_obtained),
           percentage = COALESCE($6, percentage),
           rank_position = COALESCE($7, rank_position),
           description = COALESCE($8, description),
           photo_url = COALESCE($9, photo_url),
           certificate_url = COALESCE($10, certificate_url),
           is_published = COALESCE($11, is_published),
           is_archived = COALESCE($12, is_archived),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $13
       RETURNING *`,
      [
        payload.student_name || null,
        payload.roll_number || null,
        payload.branch_name || null,
        payload.exam_name || null,
        payload.marks_obtained !== undefined && payload.marks_obtained !== '' && !Number.isNaN(Number(payload.marks_obtained)) ? Number(payload.marks_obtained) : null,
        payload.percentage !== undefined && payload.percentage !== '' && !Number.isNaN(Number(payload.percentage)) ? Number(payload.percentage) : null,
        payload.rank_position || payload.rank_title || null,
        payload.description || payload.testimonial || null,
        payload.photo_url || null,
        payload.certificate_url || null,
        typeof payload.is_published === 'boolean' ? payload.is_published : null,
        typeof payload.is_archived === 'boolean' ? payload.is_archived : null,
        id,
      ]
    );
    if (res.rows.length === 0) throw ApiError.notFound('Topper record not found.');
    const t = res.rows[0];
    return { ...t, academic_year_label: t.academic_year_name, rank_title: t.rank_position, testimonial: t.description };
  }

  // =========================================================================
  // 8. CENTRAL MEDIA LIBRARY & GALLERY
  // =========================================================================
  static async listMediaAssets({ category = 'all', search = '' } = {}) {
    const conds = [];
    const params = [];
    if (category && category !== 'all') {
      params.push(category);
      conds.push(`category = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conds.push(`(title ILIKE $${params.length} OR COALESCE(caption,'') ILIKE $${params.length} OR COALESCE(gallery_group,'') ILIKE $${params.length})`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const res = await db.query(`SELECT * FROM media_assets ${where} ORDER BY created_at DESC`, params);
    return res.rows.map((m) => ({
      ...m,
      media_url: m.url,
      media_type: m.file_type,
      placement: m.gallery_group,
    }));
  }

  static async createMediaAsset(payload, actor) {
    const {
      title,
      category = 'campus',
      file_type,
      media_type,
      mime_type = 'image/jpeg',
      file_size_bytes = 0,
      url,
      media_url,
      alt_text,
      caption,
      gallery_group,
      placement,
      is_published = true,
    } = payload;

    const finalUrl = url || media_url;
    const finalType = file_type || media_type || 'image';
    const finalGroup = gallery_group || placement || 'Campus Gallery';

    if (!title || !finalUrl) throw ApiError.badRequest('Asset title and file/URL are required.');

    const res = await db.query(
      `INSERT INTO media_assets (
         title, category, file_type, mime_type, file_size_bytes, url,
         alt_text, caption, gallery_group, is_published, uploaded_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        title.trim(),
        category,
        finalType,
        mime_type,
        Number(file_size_bytes || 0),
        finalUrl,
        alt_text || title,
        caption || '',
        finalGroup,
        Boolean(is_published),
        actor?.userId || null,
      ]
    );
    const m = res.rows[0];
    return { ...m, media_url: m.url, media_type: m.file_type, placement: m.gallery_group };
  }

  static async updateMediaAsset(id, payload) {
    const res = await db.query(
      `UPDATE media_assets
       SET title = COALESCE($1, title),
           category = COALESCE($2, category),
           url = COALESCE($3, url),
           alt_text = COALESCE($4, alt_text),
           caption = COALESCE($5, caption),
           gallery_group = COALESCE($6, gallery_group),
           is_published = COALESCE($7, is_published),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 RETURNING *`,
      [
        payload.title || null,
        payload.category || null,
        payload.url || null,
        payload.alt_text || null,
        payload.caption || null,
        payload.gallery_group || null,
        typeof payload.is_published === 'boolean' ? payload.is_published : null,
        id,
      ]
    );
    if (res.rows.length === 0) throw ApiError.notFound('Media asset not found.');
    return res.rows[0];
  }

  static async deleteMediaAsset(id, actor = null) {
    return MediaLibraryService.safeDeleteMedia(id, { force: false }, actor);
  }

  // =========================================================================
  // 9. ROLE PERMISSIONS MATRIX & REPORTS
  // =========================================================================
  static async getRolePermissions() {
    const res = await db.query(`SELECT * FROM role_permissions ORDER BY role_name ASC, module_key ASC`);
    return res.rows;
  }

  static async upsertRolePermission(payload, actor) {
    const { role_name, module_key, module_label, can_view, can_create, can_edit, can_delete, can_publish, can_approve, can_export } = payload;
    if (!role_name || !module_key) throw ApiError.badRequest('Role and module key are required.');
    const actorRole = String(actor?.role || '').toLowerCase();
    if (['chairman', 'super_admin'].includes(String(role_name).toLowerCase()) && actorRole !== 'chairman' && actorRole !== 'super_admin') {
      throw ApiError.forbidden('Only the Chairman or System Owner can modify protected Chairman/Super Admin permissions.');
    }
    if (role_name === 'chairman' && !can_view) {
      throw ApiError.badRequest('Chairman full governance view cannot be revoked.');
    }

    const res = await db.query(
      `INSERT INTO role_permissions (role_name, module_key, module_label, can_view, can_create, can_edit, can_delete, can_publish, can_approve, can_export, updated_by, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,CURRENT_TIMESTAMP)
       ON CONFLICT (role_name, module_key) DO UPDATE SET
         can_view = EXCLUDED.can_view,
         can_create = EXCLUDED.can_create,
         can_edit = EXCLUDED.can_edit,
         can_delete = EXCLUDED.can_delete,
         can_publish = EXCLUDED.can_publish,
         can_approve = EXCLUDED.can_approve,
         can_export = EXCLUDED.can_export,
         updated_by = EXCLUDED.updated_by,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [role_name, module_key, module_label || module_key, Boolean(can_view), Boolean(can_create), Boolean(can_edit), Boolean(can_delete), Boolean(can_publish), Boolean(can_approve), Boolean(can_export), actor?.userId || actor?.id || null]
    );
    cache.invalidatePrefix('rbac_user_');
    return res.rows[0];
  }

  static async generateExecutiveReport(type = 'students') {
    let rows = [];
    if (type === 'students') {
      const r = await db.query(
        `SELECT sp.admission_number, sp.roll_number, sp.first_name || ' ' || COALESCE(sp.last_name,'') AS student_name,
                b.code AS branch, s.name AS section, sp.primary_phone, sp.college_email, sp.status
         FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN sections s ON s.id = se.section_id
         ORDER BY sp.created_at DESC LIMIT 200`
      );
      rows = r.rows;
    } else if (type === 'admissions') {
      const r = await db.query(
        `SELECT application_number, applicant_name, parent_name, phone, branch_preference, status, created_at
         FROM admission_applications ORDER BY created_at DESC LIMIT 200`
      );
      rows = r.rows;
    } else if (type === 'fees') {
      const r = await db.query(
        `SELECT sp.admission_number, sp.roll_number, sp.first_name || ' ' || COALESCE(sp.last_name,'') AS student_name,
                sfa.net_payable, sfa.total_paid, sfa.balance_due, sfa.status, sfa.updated_at
         FROM student_fee_accounts sfa
         LEFT JOIN student_profiles sp ON sp.id = sfa.student_id
         ORDER BY sfa.updated_at DESC LIMIT 200`
      );
      rows = r.rows;
    } else if (type === 'transactions' || type === 'cash') {
      const cond = type === 'cash' ? `WHERE LOWER(COALESCE(p.payment_method,'')) = 'cash'` : '';
      const r = await db.query(
        `SELECT p.receipt_number, p.payment_number, sp.roll_number,
                sp.first_name || ' ' || COALESCE(sp.last_name,'') AS student_name,
                p.amount, p.payment_method, p.verification_status, p.transaction_reference, p.created_at
         FROM payments p
         LEFT JOIN student_profiles sp ON sp.id = p.student_id
         ${cond} ORDER BY p.created_at DESC LIMIT 200`
      );
      rows = r.rows;
    } else if (type === 'branches') {
      const r = await db.query(
        `SELECT b.code, b.name, b.seat_capacity, b.status,
                COUNT(DISTINCT s.id) AS sections_count,
                COUNT(DISTINCT se.student_id) AS enrolled_students
         FROM branches b
         LEFT JOIN sections s ON s.branch_id = b.id
         LEFT JOIN student_enrollments se ON se.branch_id = b.id
         GROUP BY b.id ORDER BY b.id ASC`
      );
      rows = r.rows;
    } else if (type === 'complaints') {
      const r = await db.query(
        `SELECT complaint_ticket, reporter_name, reporter_role, category, subject, status, created_at
         FROM complaints ORDER BY created_at DESC LIMIT 200`
      );
      rows = r.rows;
    } else if (type === 'publications') {
      const r = await db.query(
        `SELECT title, content_type, status, priority, publish_at FROM college_publications ORDER BY created_at DESC LIMIT 200`
      );
      rows = r.rows;
    } else if (type === 'faculty') {
      const r = await db.query(
        `SELECT fp.employee_id, fp.first_name || ' ' || COALESCE(fp.last_name,'') AS faculty_name,
                fp.designation, fp.qualification, fp.phone, u.email, fp.status
         FROM faculty_profiles fp LEFT JOIN users u ON u.id = fp.user_id ORDER BY fp.created_at DESC LIMIT 200`
      );
      rows = r.rows;
    } else if (type === 'attendance') {
      const r = await db.query(
        `SELECT s.id AS session_id, s.attendance_date, s.status AS session_status, COUNT(r.id) AS total_marked,
                COUNT(*) FILTER (WHERE r.status = 'present') AS present_count
         FROM attendance_sessions s
         LEFT JOIN attendance_records r ON r.session_id = s.id
         GROUP BY s.id ORDER BY s.attendance_date DESC LIMIT 100`
      );
      rows = r.rows;
    } else if (type === 'examinations') {
      const r = await db.query(
        `SELECT id, name, exam_type, start_date, end_date, status FROM examinations ORDER BY start_date DESC LIMIT 100`
      );
      rows = r.rows;
    }
    return { rows, total: rows.length };
  }

  // =========================================================================
  // 10. CUSTOM MODULE & FIELD MANAGEMENT (METADATA-DRIVEN)
  // =========================================================================
  static async listCustomModules(userRole = 'chairman') {
    const [modsRes, fieldsRes] = await Promise.all([
      db.query(`SELECT * FROM custom_modules WHERE is_active = TRUE ORDER BY created_at ASC`),
      db.query(`SELECT * FROM custom_module_fields ORDER BY sort_order ASC, id ASC`),
    ]);

    const fieldMap = {};
    for (const f of fieldsRes.rows) {
      fieldMap[f.module_id] = fieldMap[f.module_id] || [];
      fieldMap[f.module_id].push(f);
    }

    return modsRes.rows
      .filter((m) => userRole === 'chairman' || userRole === 'super_admin' || (m.allowed_roles || []).includes(userRole))
      .map((m) => ({
        ...m,
        fields: fieldMap[m.id] || [],
      }));
  }

  static async createCustomModule(payload, actor) {
    const { name, description, icon = 'Layers', nav_group = 'Custom Modules', allowed_roles = ['chairman', 'principal'], fields = [] } = payload;
    if (!name) throw ApiError.badRequest('Module name is required.');

    const rolesArr = Array.isArray(allowed_roles)
      ? allowed_roles
      : String(allowed_roles || 'chairman,principal').split(',').map((s) => s.trim()).filter(Boolean);

    const slugBase = (payload.slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom-module';
    const slug = payload.slug ? slugBase : `${slugBase}-${Date.now().toString(36).slice(-4)}`;

    return withTransaction(async (client) => {
      const mRes = await client.query(
        `INSERT INTO custom_modules (slug, name, description, icon, nav_group, allowed_roles, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [slug, name.trim(), description || '', icon, nav_group, rolesArr, actor?.userId || null]
      );
      const mod = mRes.rows[0];

      const insertedFields = [];
      for (let i = 0; i < fields.length; i++) {
        const f = fields[i];
        const fKey = (f.field_key || f.field_label || `field_${i + 1}`)
          .toLowerCase()
          .replace(/[^a-z0-9_]+/g, '_');
        const fRes = await client.query(
          `INSERT INTO custom_module_fields (module_id, field_key, field_label, field_type, is_required, options_json, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [mod.id, fKey, f.field_label || fKey, f.field_type || 'text', Boolean(f.is_required), JSON.stringify(f.options || []), i]
        );
        insertedFields.push(fRes.rows[0]);
      }

      return { ...mod, fields: insertedFields };
    });
  }

  static async addCustomModuleField(moduleId, field, actor) {
    const fKey = (field.field_key || field.field_label)
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_');
    const optionsArr = Array.isArray(field.options)
      ? field.options
      : String(field.select_options || '').split(',').map((s) => s.trim()).filter(Boolean);
    const res = await db.query(
      `INSERT INTO custom_module_fields (module_id, field_key, field_label, field_type, is_required, options_json, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6, COALESCE((SELECT MAX(sort_order)+1 FROM custom_module_fields WHERE module_id = $1), 0))
       RETURNING *`,
      [moduleId, fKey, field.field_label, field.field_type || 'text', Boolean(field.is_required), JSON.stringify(optionsArr)]
    );
    const row = res.rows[0];
    return { ...row, select_options: Array.isArray(row.options_json) ? row.options_json.join(', ') : '' };
  }

  static assertCustomModuleAccess(mod, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (['chairman', 'super_admin'].includes(role)) return;
    const allowed = Array.isArray(mod?.allowed_roles) ? mod.allowed_roles.map((r) => String(r).toLowerCase()) : [];
    if (allowed.length > 0 && allowed.includes(role)) return;
    throw ApiError.forbidden('You do not have permission to access this custom module.');
  }

  static async listCustomModuleRecords(slug, includeArchived = false, actor = null) {
    const modRes = await db.query(`SELECT * FROM custom_modules WHERE slug = $1 AND is_active = TRUE`, [slug]);
    if (modRes.rows.length === 0) throw ApiError.notFound('Custom module not found.');
    const mod = modRes.rows[0];
    this.assertCustomModuleAccess(mod, actor);

    const [fieldsRes, recRes] = await Promise.all([
      db.query(`SELECT * FROM custom_module_fields WHERE module_id = $1 ORDER BY sort_order ASC`, [mod.id]),
      db.query(
        `SELECT * FROM custom_module_records WHERE module_id = $1 ${includeArchived ? '' : "AND status = 'active'"} ORDER BY created_at DESC`,
        [mod.id]
      ),
    ]);

    return {
      module: mod,
      fields: fieldsRes.rows.map((f) => ({
        ...f,
        select_options: Array.isArray(f.options_json) ? f.options_json.join(', ') : '',
      })),
      records: recRes.rows.map((r) => ({ ...r, record_data: r.data_json })),
    };
  }

  static async createCustomModuleRecord(slug, body, actor) {
    const dataJson = body?.data || body?.data_json || body || {};
    const modRes = await db.query(`SELECT * FROM custom_modules WHERE slug = $1 AND is_active = TRUE`, [slug]);
    if (modRes.rows.length === 0) throw ApiError.notFound('Custom module not found.');
    const mod = modRes.rows[0];
    this.assertCustomModuleAccess(mod, actor);

    const fieldsRes = await db.query(`SELECT * FROM custom_module_fields WHERE module_id = $1`, [mod.id]);
    for (const f of fieldsRes.rows) {
      if (f.is_required && (dataJson[f.field_key] === undefined || dataJson[f.field_key] === '')) {
        throw ApiError.badRequest(`Required field "${f.field_label}" is missing.`);
      }
    }

    const ins = await db.query(
      `INSERT INTO custom_module_records (module_id, data_json, status, created_by)
       VALUES ($1, $2, 'active', $3) RETURNING *`,
      [mod.id, JSON.stringify(dataJson || {}), actor?.userId || null]
    );
    const r = ins.rows[0];
    return { ...r, record_data: r.data_json };
  }

  static async updateCustomModuleRecord(recordId, payload, actor = null) {
    const recRes = await db.query(
      `SELECT r.id, m.allowed_roles
       FROM custom_module_records r
       JOIN custom_modules m ON m.id = r.module_id
       WHERE r.id = $1`,
      [recordId]
    );
    if (recRes.rows.length === 0) throw ApiError.notFound('Record not found.');
    this.assertCustomModuleAccess({ allowed_roles: recRes.rows[0].allowed_roles }, actor);

    const res = await db.query(
      `UPDATE custom_module_records
       SET data_json = COALESCE($1, data_json),
           status = COALESCE($2, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3 RETURNING *`,
      [payload.data_json ? JSON.stringify(payload.data_json) : null, payload.status || null, recordId]
    );
    return res.rows[0];
  }
}
