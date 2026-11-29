import { db } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { SuperadminService } from './superadmin.service.js';
import bcrypt from 'bcryptjs';

export class FacultyStudentRegistrationService {
  // =========================================================================
  // 1. FACULTY REGISTRATION & MANAGEMENT
  // =========================================================================

  /**
   * List faculty registration requests
   */
  static async listFacultyRequests({ status = 'all', page = 1, limit = 20 } = {}) {
    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
    const params = [];
    let whereClause = '';

    if (status && status !== 'all') {
      params.push(status);
      whereClause = `WHERE fr.status = $1`;
    }

    const query = `
      SELECT 
        fr.*, b.name as branch_name, b.code as branch_code,
        u.email as approver_email
      FROM faculty_registration_requests fr
      LEFT JOIN branches b ON fr.primary_branch_id = b.id
      LEFT JOIN users u ON fr.approved_by = u.id
      ${whereClause}
      ORDER BY fr.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    params.push(parseInt(limit, 10), offset);

    const [rowsRes, countRes] = await Promise.all([
      db.query(query, params),
      db.query(`SELECT COUNT(*) as total FROM faculty_registration_requests fr ${whereClause}`, params.slice(0, -2)),
    ]);

    return {
      requests: rowsRes.rows,
      pagination: {
        total: parseInt(countRes.rows[0]?.total || 0, 10),
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
      },
    };
  }

  /**
   * Submit new faculty registration request
   */
  static async submitFacultyRequest(data) {
    const {
      firstName, lastName, email, phone, gender, designation,
      qualification, experienceYears, specialization, primaryBranchId,
      proposedEmployeeId, assignedSubjects = [],
    } = data;

    if (!firstName || !lastName || !email || !phone || !qualification) {
      throw ApiError.badRequest('Required fields: firstName, lastName, email, phone, qualification');
    }

    const dupCheck = await db.query(
      `SELECT id FROM faculty_registration_requests WHERE email = $1 AND status = 'pending'`,
      [email]
    );
    if (dupCheck.rows.length > 0) {
      throw ApiError.conflict('A pending registration request already exists for this email address');
    }

    const res = await db.query(
      `INSERT INTO faculty_registration_requests
       (first_name, last_name, email, phone, gender, designation, qualification, experience_years, specialization, primary_branch_id, proposed_employee_id, assigned_subjects, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'pending')
       RETURNING *`,
      [
        firstName, lastName, email, phone, gender || 'Other',
        designation || 'Lecturer', qualification, experienceYears || 0,
        specialization || null, primaryBranchId || 1,
        proposedEmployeeId || `FAC-${Math.floor(100 + Math.random() * 900)}`,
        JSON.stringify(assignedSubjects),
      ]
    );

    return {
      message: 'Faculty registration request submitted successfully',
      request: res.rows[0],
    };
  }

  /**
   * Approve faculty registration & create account
   */
  static async approveFacultyRequest({ requestId, adminUser, employeeId, assignedSubjects = [] }) {
    const reqRes = await db.query(`SELECT * FROM faculty_registration_requests WHERE id = $1`, [requestId]);
    if (reqRes.rows.length === 0) throw ApiError.notFound('Registration request not found');
    const request = reqRes.rows[0];

    const finalEmpId = employeeId || request.proposed_employee_id || `FAC-2026-${Math.floor(100 + Math.random() * 900)}`;

    const roleRes = await db.query(`SELECT id FROM roles WHERE name = 'faculty'`);
    const facultyRoleId = roleRes.rows[0]?.id || 3;

    let userId;
    const existingUser = await db.query(`SELECT id FROM users WHERE email = $1`, [request.email]);
    if (existingUser.rows.length > 0) {
      userId = existingUser.rows[0].id;
      await db.query(
        `UPDATE users SET role_id = $1, faculty_id = $2, is_active = TRUE WHERE id = $3`,
        [facultyRoleId, finalEmpId, userId]
      );
    } else {
      const defaultPassword = 'Faculty@2026';
      const hash = await bcrypt.hash(defaultPassword, 10);
      const newUser = await db.query(
        `INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified, faculty_id)
         VALUES ($1, $2, $3, TRUE, TRUE, $4)
         RETURNING id`,
        [request.email, hash, facultyRoleId, finalEmpId]
      );
      userId = newUser.rows[0].id;
    }

    let facultyProfileId;
    const newProf = await db.query(
      `INSERT INTO faculty_profiles 
       (user_id, employee_code, first_name, last_name, contact_phone, designation, qualifications, specialization, date_of_joining, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_DATE, TRUE)
       ON CONFLICT (user_id) DO UPDATE SET employee_code = EXCLUDED.employee_code
       RETURNING id`,
      [
        userId, finalEmpId, request.first_name, request.last_name, request.phone,
        request.designation, request.qualification, request.specialization,
      ]
    );
    facultyProfileId = newProf.rows[0].id;

    const subjectsToAssign = assignedSubjects.length > 0 ? assignedSubjects : (Array.isArray(request.assigned_subjects) ? request.assigned_subjects : []);
    for (const subId of subjectsToAssign) {
      await db.query(
        `INSERT INTO faculty_assignment_history (faculty_id, subject_id, assignment_action, assigned_by, notes)
         VALUES ($1, $2, 'assigned', $3, 'Initial subject assignment upon registration approval')`,
        [facultyProfileId, parseInt(subId, 10), adminUser.id]
      );
    }

    await db.query(
      `UPDATE faculty_registration_requests 
       SET status = 'approved', approved_by = $1, created_user_id = $2, created_faculty_id = $3, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $4`,
      [adminUser.id, userId, facultyProfileId, requestId]
    );

    await SuperadminService.logAdminAudit({
      actorId: adminUser.id,
      actorName: adminUser.name || 'Admin',
      actorRole: adminUser.role || 'principal',
      action: 'APPROVE_FACULTY_REGISTRATION',
      entityType: 'faculty_profiles',
      entityId: facultyProfileId,
      previousState: { status: 'pending' },
      newState: { status: 'approved', employeeId: finalEmpId },
      reason: `Approved faculty registration for ${request.first_name} ${request.last_name}`,
    });

    return {
      message: 'Faculty registration approved and account activated',
      employeeId: finalEmpId,
      facultyProfileId,
    };
  }

  /**
   * Reject faculty registration
   */
  static async rejectFacultyRequest({ requestId, adminUser, reason }) {
    if (!reason) throw ApiError.badRequest('Rejection reason required');

    await db.query(
      `UPDATE faculty_registration_requests 
       SET status = 'rejected', approved_by = $1, rejected_reason = $2, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $3`,
      [adminUser.id, reason, requestId]
    );

    return { message: 'Faculty request rejected', status: 'rejected' };
  }

  // =========================================================================
  // 2. STUDENT REGISTRATION & PLACEMENT MANAGEMENT
  // =========================================================================

  /**
   * List student registration requests
   */
  static async listStudentRequests({ status = 'all', page = 1, limit = 20 } = {}) {
    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
    const params = [];
    let whereClause = '';

    if (status && status !== 'all') {
      params.push(status);
      whereClause = `WHERE sr.status = $1`;
    }

    const query = `
      SELECT 
        sr.*, b.name as branch_name, b.code as branch_code, y.name as year_name
      FROM student_registration_requests sr
      LEFT JOIN branches b ON sr.branch_id = b.id
      LEFT JOIN years y ON sr.year_id = y.id
      ${whereClause}
      ORDER BY sr.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    params.push(parseInt(limit, 10), offset);

    const [rowsRes, countRes] = await Promise.all([
      db.query(query, params),
      db.query(`SELECT COUNT(*) as total FROM student_registration_requests sr ${whereClause}`, params.slice(0, -2)),
    ]);

    return {
      requests: rowsRes.rows,
      pagination: {
        total: parseInt(countRes.rows[0]?.total || 0, 10),
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
      },
    };
  }

  /**
   * Submit direct student registration request
   */
  static async submitStudentRequest(data) {
    const {
      firstName, lastName, email, phone, dateOfBirth, gender,
      branchId, yearId, academicYearId, guardianName, guardianPhone,
      guardianEmail, address, tenthBoard, tenthPercentage,
    } = data;

    if (!firstName || !lastName || !email || !phone || !branchId) {
      throw ApiError.badRequest('Required: firstName, lastName, email, phone, branchId');
    }

    const res = await db.query(
      `INSERT INTO student_registration_requests
       (first_name, last_name, email, phone, date_of_birth, gender, branch_id, year_id, academic_year_id, guardian_name, guardian_phone, guardian_email, address, tenth_board, tenth_percentage, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'pending')
       RETURNING *`,
      [
        firstName, lastName, email, phone, dateOfBirth || '2008-01-01', gender || 'Male',
        branchId || 1, yearId || 1, academicYearId || 1,
        guardianName || null, guardianPhone || null, guardianEmail || null,
        address || null, tenthBoard || 'State Board', tenthPercentage || 85.0,
      ]
    );

    return {
      message: 'Student registration request submitted',
      request: res.rows[0],
    };
  }

  /**
   * Approve student registration, generate ID, and place in section
   */
  static async approveStudentRequest({ requestId, adminUser, admissionNumber, sectionId }) {
    const reqRes = await db.query(`SELECT * FROM student_registration_requests WHERE id = $1`, [requestId]);
    if (reqRes.rows.length === 0) throw ApiError.notFound('Registration request not found');
    const req = reqRes.rows[0];

    const finalAdmissionNum = admissionNumber || req.admission_number || `STU-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    const roleRes = await db.query(`SELECT id FROM roles WHERE name = 'student'`);
    const studentRoleId = roleRes.rows[0]?.id || 4;

    let userId;
    const existingUser = await db.query(`SELECT id FROM users WHERE email = $1`, [req.email]);
    if (existingUser.rows.length > 0) {
      userId = existingUser.rows[0].id;
    } else {
      const hash = await bcrypt.hash('Student@2026', 10);
      const newUser = await db.query(
        `INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified, student_id)
         VALUES ($1, $2, $3, TRUE, TRUE, $4)
         RETURNING id`,
        [req.email, hash, studentRoleId, finalAdmissionNum]
      );
      userId = newUser.rows[0].id;
    }

    let studentProfileId;
    const newProf = await db.query(
      `INSERT INTO student_profiles 
       (user_id, admission_number, roll_number, first_name, last_name, date_of_birth, gender, primary_phone)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (user_id) DO UPDATE SET admission_number = EXCLUDED.admission_number
       RETURNING id`,
      [
        userId, finalAdmissionNum, `ROLL-${finalAdmissionNum.slice(-4)}`,
        req.first_name, req.last_name, req.date_of_birth, req.gender, req.phone,
      ]
    );
    studentProfileId = newProf.rows[0].id;

    // Enroll in student_enrollments
    await db.query(
      `INSERT INTO student_enrollments
       (student_id, academic_year_id, year_id, branch_id, section_id, status)
       VALUES ($1, $2, $3, $4, $5, 'enrolled')
       ON CONFLICT (student_id, academic_year_id) DO UPDATE SET section_id = EXCLUDED.section_id`,
      [studentProfileId, req.academic_year_id || 1, req.year_id || 1, req.branch_id || 1, sectionId || 1]
    );

    // Fee Account
    const activeFeeStructure = await db.query(
      `SELECT id, total_amount FROM fee_structures WHERE branch_id = $1 AND year_id = $2 AND is_active = TRUE LIMIT 1`,
      [req.branch_id, req.year_id]
    );
    if (activeFeeStructure.rows.length > 0) {
      await db.query(
        `INSERT INTO student_fee_accounts (student_id, fee_structure_id, total_fee, net_fee, balance_amount, payment_status)
         VALUES ($1, $2, $3, $3, $3, 'unpaid')
         ON CONFLICT (student_id, fee_structure_id) DO NOTHING`,
        [studentProfileId, activeFeeStructure.rows[0].id, activeFeeStructure.rows[0].total_amount]
      );
    }

    // Update request
    await db.query(
      `UPDATE student_registration_requests 
       SET status = 'approved', approved_by = $1, created_user_id = $2, created_student_id = $3, admission_number = $4, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $5`,
      [adminUser.id, userId, studentProfileId, finalAdmissionNum, requestId]
    );

    await SuperadminService.logAdminAudit({
      actorId: adminUser.id,
      actorName: adminUser.name || 'Admin',
      actorRole: adminUser.role || 'principal',
      action: 'APPROVE_STUDENT_REGISTRATION',
      entityType: 'student_profiles',
      entityId: studentProfileId,
      previousState: { status: 'pending' },
      newState: { status: 'approved', admissionNumber: finalAdmissionNum },
      reason: `Direct student registration approved: ${req.first_name} ${req.last_name}`,
    });

    return {
      message: 'Student registration approved and enrolled',
      admissionNumber: finalAdmissionNum,
      studentProfileId,
    };
  }

  // =========================================================================
  // 3. ACADEMIC STRUCTURE (BRANCHES, COURSES, SECTIONS & IMPACT ANALYSIS)
  // =========================================================================

  /**
   * Get complete academic hierarchy with live student and faculty counts
   */
  static async getAcademicHierarchy() {
    const [branchesRes, yearsRes, sectionsRes] = await Promise.all([
      db.query(`
        SELECT 
          b.*,
          (SELECT COUNT(*) FROM student_enrollments se WHERE se.branch_id = b.id AND se.status = 'enrolled') as student_count,
          (SELECT COUNT(DISTINCT fa.faculty_id) FROM faculty_assignments fa WHERE fa.branch_id = b.id) as faculty_count
        FROM branches b
        ORDER BY b.id ASC
      `),
      db.query(`SELECT * FROM years ORDER BY id ASC`),
      db.query(`
        SELECT 
          s.*, b.name as branch_name, b.code as branch_code, y.name as year_name,
          (SELECT COUNT(*) FROM student_enrollments se WHERE se.section_id = s.id AND se.status = 'enrolled') as enrolled_count
        FROM sections s
        JOIN branches b ON s.branch_id = b.id
        JOIN years y ON s.year_id = y.id
        ORDER BY s.branch_id, s.year_id, s.name
      `),
    ]);

    return {
      branches: branchesRes.rows,
      years: yearsRes.rows,
      sections: sectionsRes.rows,
    };
  }

  /**
   * Check impact of altering or deactivating a branch or section
   */
  static async checkImpactAnalysis({ branchId, sectionId }) {
    if (branchId) {
      const [stuRes, facRes, feeRes] = await Promise.all([
        db.query(`SELECT COUNT(*) as count FROM student_enrollments WHERE branch_id = $1 AND status = 'enrolled'`, [branchId]),
        db.query(`SELECT COUNT(DISTINCT faculty_id) as count FROM faculty_assignments WHERE branch_id = $1`, [branchId]),
        db.query(`SELECT COUNT(*) as count FROM fee_structures WHERE branch_id = $1`, [branchId]),
      ]);

      const activeStudents = parseInt(stuRes.rows[0]?.count || 0, 10);
      const activeFaculty = parseInt(facRes.rows[0]?.count || 0, 10);
      const linkedFeeStructures = parseInt(feeRes.rows[0]?.count || 0, 10);

      return {
        type: 'branch',
        id: branchId,
        activeStudents,
        activeFaculty,
        linkedFeeStructures,
        safeToDeactivate: activeStudents === 0,
      };
    }

    if (sectionId) {
      const stuRes = await db.query(`SELECT COUNT(*) as count FROM student_enrollments WHERE section_id = $1 AND status = 'enrolled'`, [sectionId]);
      const activeStudents = parseInt(stuRes.rows[0]?.count || 0, 10);
      return {
        type: 'section',
        id: sectionId,
        activeStudents,
        safeToDeactivate: activeStudents === 0,
      };
    }

    return null;
  }
}
