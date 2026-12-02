import { query } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { ROLES } from '../config/roles.js';

/**
 * Verifies against the live database that the user account is still active and unlocked
 * so disabled/deactivated accounts cannot bypass access restrictions even with an un-expired JWT.
 */
export const assertActiveUserAccount = async (userId) => {
  if (!userId) throw ApiError.unauthorized('Authentication required');
  const userRow = (
    await query(
      `SELECT id, email, is_active, COALESCE(is_deleted, FALSE) AS is_deleted
       FROM users WHERE id = $1 LIMIT 1`,
      [userId]
    )
  ).rows[0];
  if (!userRow) throw ApiError.unauthorized('Account record not found');

  if (!userRow.is_active || userRow.is_deleted) {
    throw ApiError.forbidden('Your portal account is inactive or disabled. Contact College Administration.', 'ACCOUNT_DISABLED');
  }
  return userRow;
};

/**
 * Resolves the canonical student_profiles record linked to an authenticated student user.
 */
export const resolveStudentForUser = async (userId) => {
  const row = (
    await query(
      `SELECT sp.*
       FROM student_profiles sp
       WHERE sp.is_deleted = FALSE
         AND (
           sp.user_id = $1
           OR EXISTS (SELECT 1 FROM student_account_links sal WHERE sal.student_id = sp.id AND sal.user_id = $1)
         )
       ORDER BY CASE WHEN sp.user_id = $1 THEN 0 ELSE 1 END, sp.created_at DESC
       LIMIT 1`,
      [userId]
    )
  ).rows[0];
  return row || null;
};

/**
 * Returns all verified active linked child profiles for an authenticated parent user.
 */
export const getVerifiedLinkedChildren = async (parentUserId) => {
  const res = await query(
    `SELECT sp.*, psl.relationship_type, psl.is_primary_contact,
            COALESCE(psl.verification_status, 'verified') AS link_verification_status,
            se.academic_year_id, se.branch_id, se.year_id, se.section_id, se.roll_number,
            ay.name AS academic_year_name, b.code AS branch_code, b.name AS branch_name,
            y.name AS year_name, sec.code AS section_code, sec.name AS section_name
     FROM parent_student_links psl
     JOIN parent_profiles pp ON pp.id = psl.parent_id
     JOIN student_profiles sp ON sp.id = psl.student_id AND sp.is_deleted = FALSE
     LEFT JOIN student_enrollments se ON se.student_id = sp.id AND LOWER(COALESCE(se.status,'active')) IN ('active','enrolled')
     LEFT JOIN academic_years ay ON ay.id = se.academic_year_id
     LEFT JOIN branches b ON b.id = se.branch_id
     LEFT JOIN years y ON y.id = se.year_id
     LEFT JOIN sections sec ON sec.id = se.section_id
     WHERE pp.user_id = $1
       AND LOWER(COALESCE(psl.verification_status, 'verified')) IN ('verified', 'approved')
     ORDER BY psl.is_primary_contact DESC, sp.first_name ASC`,
    [parentUserId]
  );
  return res.rows;
};

/**
 * Authorizes an authenticated actor for student/parent portal endpoints and resolves
 * the exact validated studentId. Throws 403 on cross-student or unlinked-child access.
 */
export const assertActorCanAccessStudentPortal = async (actor, requestedStudentId = null) => {
  await assertActiveUserAccount(actor?.id);
  const role = String(actor?.role || '').toLowerCase();

  if ([ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL].includes(role)) {
    if (!requestedStudentId) throw ApiError.badRequest('studentId is required for executive preview');
    const st = (await query('SELECT id FROM student_profiles WHERE id = $1 AND is_deleted = FALSE', [requestedStudentId])).rows[0];
    if (!st) throw ApiError.notFound('Student record not found');
    return st.id;
  }

  if (role === ROLES.STUDENT) {
    const own = await resolveStudentForUser(actor.id);
    if (!own) throw ApiError.notFound('No student profile is linked to this account');
    if (requestedStudentId && String(requestedStudentId) !== String(own.id)) {
      throw ApiError.forbidden('Students may only access their own records', 'PORTAL_OWN_RECORD_ONLY');
    }
    return own.id;
  }

  if (role === ROLES.PARENT) {
    const children = await getVerifiedLinkedChildren(actor.id);
    if (!children.length) {
      throw ApiError.forbidden('No verified linked children are associated with this parent account', 'NO_VERIFIED_CHILDREN');
    }
    if (!requestedStudentId) return children[0].id;
    const match = children.find((c) => String(c.id) === String(requestedStudentId));
    if (!match) {
      throw ApiError.forbidden('Parents may only access records of verified linked children', 'PORTAL_LINKED_CHILD_ONLY');
    }
    return match.id;
  }

  throw ApiError.forbidden('Role not authorized for Student/Parent portal resources');
};
