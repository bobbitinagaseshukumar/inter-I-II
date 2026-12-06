import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../database/index.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { validatePassword } from '../utils/passwordPolicy.js';
import { sendTransactionalEmail } from './email.service.js';
import { ROLES } from '../config/roles.js';
import { cache } from '../utils/cache.js';
import { verifyTotpCode } from './security/securityOps.service.js';

async function getEnforcedAuthPolicies() {
  const cached = cache.get('sec_enforced_policies');
  if (cached) return cached;
  const defaults = {
    maxFailedAttempts: 5,
    lockoutDurationMinutes: 30,
    privilegedMfaRequired: false,
    sessionMaxIdleMinutes: 240,
  };
  if (!db.pool) return defaults;
  try {
    const res = await db.query(
      `SELECT policy_key, rules_json, is_enforced FROM security_policies WHERE policy_key IN ('account_lockout', 'authentication_hardening')`
    );
    for (const row of res.rows) {
      if (!row.is_enforced || !row.rules_json) continue;
      if (row.policy_key === 'account_lockout') {
        if (row.rules_json.max_failed_attempts) defaults.maxFailedAttempts = Number(row.rules_json.max_failed_attempts);
        if (row.rules_json.lockout_duration_minutes) defaults.lockoutDurationMinutes = Number(row.rules_json.lockout_duration_minutes);
      }
      if (row.policy_key === 'authentication_hardening') {
        if (typeof row.rules_json.privileged_mfa_required === 'boolean') defaults.privilegedMfaRequired = row.rules_json.privileged_mfa_required;
        if (row.rules_json.session_max_idle_minutes) defaults.sessionMaxIdleMinutes = Number(row.rules_json.session_max_idle_minutes);
      }
    }
    cache.set('sec_enforced_policies', defaults, 30_000);
  } catch {
    // Use safe defaults before migration 049
  }
  return defaults;
}

// Development mock accounts fallback for zero-network testing
const DEV_MOCK_ACCOUNTS = {
  'nagaseshukumarbobbiti@gmail.com': {
    id: 'f8d1e2a3-0000-4000-a000-000000000000',
    email: 'nagaseshukumarbobbiti@gmail.com',
    name: 'Sri B. Seshu Kumar (Chairman)',
    role: 'chairman',
    roleId: 18,
    passwordHash: bcrypt.hashSync('seshu@2409', 10),
    isActive: true,
    isEmailVerified: true,
    mfaEnabled: true,
  },
  'bobbitinagaseshukumar@gmail.com': {
    id: 'f8d1e2a3-0000-4000-a000-000000000001',
    email: 'bobbitinagaseshukumar@gmail.com',
    name: 'Dr. Anand Sharma (Principal)',
    role: 'principal',
    roleId: 2,
    passwordHash: bcrypt.hashSync('kumar@2409', 10),
    isActive: true,
    isEmailVerified: true,
    mfaEnabled: true,
  },
  'faculty@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000004',
    email: 'faculty@collegeportal.edu',
    name: 'Prof. Meenakshi Rao',
    role: 'faculty',
    roleId: 4,
    passwordHash: bcrypt.hashSync('College@2026A', 10),
    isActive: true,
    isEmailVerified: true,
  },
  'student@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000002',
    email: 'student@collegeportal.edu',
    name: 'Rahul Varma',
    studentId: 'STU-2026-001',
    role: 'student',
    roleId: 5,
    passwordHash: bcrypt.hashSync('College@2026A', 10),
    isActive: true,
    isEmailVerified: true,
  },
  'parent@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000003',
    email: 'parent@collegeportal.edu',
    name: 'Suresh Varma',
    role: 'parent',
    roleId: 6,
    passwordHash: bcrypt.hashSync('College@2026A', 10),
    isActive: true,
    isEmailVerified: true,
  },
  'accountant@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000006',
    email: 'accountant@collegeportal.edu',
    name: 'Sri R. Ramanathan (Accountant)',
    role: 'accountant',
    roleId: 60,
    passwordHash: bcrypt.hashSync('College@2026A', 10),
    isActive: true,
    isEmailVerified: true,
  },
};

const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

// Cached Google public x509 certificates for Firebase ID token verification
let cachedGoogleCerts = null;
let cachedGoogleCertsExpiry = 0;

const fetchGooglePublicCerts = async () => {
  if (cachedGoogleCerts && Date.now() < cachedGoogleCertsExpiry) {
    return cachedGoogleCerts;
  }
  const response = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!response.ok) {
    throw new Error('Unable to fetch Google security certificates');
  }
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) * 1000 : 3600 * 1000;
  cachedGoogleCerts = await response.json();
  cachedGoogleCertsExpiry = Date.now() + ttlMs;
  return cachedGoogleCerts;
};

const verifyFirebaseIdToken = async (idToken) => {
  if (!idToken || typeof idToken !== 'string') {
    throw ApiError.badRequest('A valid Google authentication token (idToken) is required.');
  }

  const decoded = jwt.decode(idToken, { complete: true });
  const kid = decoded?.header?.kid;
  if (!kid) {
    throw ApiError.unauthorized('Invalid Google ID token header.');
  }

  const certs = await fetchGooglePublicCerts();
  let publicKey = certs[kid];
  if (!publicKey) {
    // Force refresh certificates once on key rotation
    cachedGoogleCertsExpiry = 0;
    const freshCerts = await fetchGooglePublicCerts();
    publicKey = freshCerts[kid];
  }

  if (!publicKey) {
    throw ApiError.unauthorized('Unable to verify Google ID token signature key.');
  }

  const projectId = env.FIREBASE_PROJECT_ID || 'inter-i-ii';
  try {
    const verifiedPayload = jwt.verify(idToken, publicKey, {
      algorithms: ['RS256'],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
    });

    if (!verifiedPayload.email) {
      throw ApiError.unauthorized('Verified Google account did not return an email address.');
    }

    return {
      email: verifiedPayload.email,
      name: verifiedPayload.name || verifiedPayload.email.split('@')[0],
      emailVerified: verifiedPayload.email_verified !== false,
      uid: verifiedPayload.sub,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw ApiError.unauthorized('Google authentication token expired or invalid. Please try again.');
  }
};

const generateTokens = (user) => {
  const sessionId = crypto.randomUUID();
  const payload = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    roleId: user.roleId || user.role_id || null,
    studentId: user.studentId || user.student_id || null,
    sid: sessionId,
  };

  const accessToken = jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN || '1d',
  });

  const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN || '7d',
  });

  return { accessToken, refreshToken, sessionId };
};

const recordLoginSession = async ({ userId, sessionId, refreshToken, ipAddress, userAgent }) => {
  if (!db.pool || !userId) return;
  try {
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const ua = String(userAgent || 'Unknown Browser/Device');
    const deviceName = ua.includes('Mobile') ? 'Mobile Browser' : ua.includes('Mozilla') ? 'Desktop Web Browser' : ua.slice(0, 80);
    await db.query(
      `INSERT INTO user_tokens (user_id, refresh_token_hash, user_agent, ip_address, expires_at, is_revoked, session_id, device_name, last_active_at)
       VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7, CURRENT_TIMESTAMP)`,
      [userId, hashToken(refreshToken), ua.slice(0, 300), ipAddress || null, expiresAt, sessionId, deviceName]
    );
  } catch {
    // Session telemetry is non-fatal
  }
};

export class AuthService {
  /**
   * Log security event in audit table
   */
  static async logSecurityEvent({ userId, eventType, ipAddress, userAgent, details = {} }) {
    if (db.pool) {
      try {
        await db.query(
          `INSERT INTO security_events (user_id, event_type, ip_address, user_agent, details)
           VALUES ($1, $2, $3, $4, $5)`,
          [userId || null, eventType, ipAddress || null, userAgent || null, JSON.stringify(details)]
        );
      } catch (err) {
        // Logging fail safe
      }
    }
  }

  /**
   * 1. Multi-role Unified Login
   */
  static async login({ identifier, password, role, ipAddress, userAgent }) {
    if (!identifier || !password) {
      throw ApiError.badRequest('Identifier (email or registered ID) and password are required.');
    }

    const cleanIdentifier = identifier.toLowerCase().trim();
    const targetRole = (role || 'student').toLowerCase().trim();

    let user = null;

    if (db.pool) {
      try {
        const query = `
          SELECT u.id, u.email, u.username, u.student_id, u.faculty_id, u.password_hash,
                 u.is_active, u.is_email_verified, u.is_locked, u.locked_until,
                 u.failed_login_attempts, u.force_password_reset, u.mfa_enabled,
                 r.name as role, r.id as role_id,
                 COALESCE(sp.first_name || ' ' || sp.last_name, fp.first_name || ' ' || fp.last_name, ap.first_name || ' ' || ap.last_name, u.email) as name
          FROM users u
          JOIN roles r ON u.role_id = r.id
          LEFT JOIN student_profiles sp ON u.id = sp.user_id
          LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
          LEFT JOIN admin_profiles ap ON u.id = ap.user_id
          WHERE (u.email = $1 OR u.username = $1 OR u.student_id = $1 OR u.faculty_id = $1)
            AND u.is_deleted = FALSE
        `;
        const res = await db.query(query, [cleanIdentifier]);
        if (res.rows.length > 0) {
          user = res.rows[0];
        }
      } catch (dbErr) {
        // Fall back to dev accounts if offline
      }
    }

    // Fallback only in offline standalone development (never when DB connected or production)
    if (!user && !env.isProduction && !db.pool && DEV_MOCK_ACCOUNTS[cleanIdentifier]) {
      const dev = DEV_MOCK_ACCOUNTS[cleanIdentifier];
      user = {
        id: dev.id,
        email: dev.email,
        name: dev.name,
        student_id: dev.studentId,
        password_hash: dev.passwordHash,
        role: dev.role,
        role_id: dev.roleId,
        is_active: dev.isActive,
        is_email_verified: dev.isEmailVerified,
        is_locked: false,
        failed_login_attempts: 0,
        force_password_reset: false,
        mfa_enabled: dev.mfaEnabled || false,
      };
    }

    // Safe error message to avoid enumeration
    if (!user) {
      await this.logSecurityEvent({
        eventType: 'LOGIN_FAILED',
        ipAddress,
        userAgent,
        details: { identifier: cleanIdentifier, role: targetRole, reason: 'USER_NOT_FOUND' },
      });
      throw ApiError.unauthorized('Invalid login credentials or unauthorized access for this portal.');
    }

    // Role portal validation:
    // Chairman and Super Admin can access Chairman portal
    // Principal can access Principal portal
    // Faculty can access Faculty portal
    // Student can access Student portal
    // Parent can access Parent portal
    const isChairmanPortal = targetRole === 'chairman';
    const isPrincipalPortal = targetRole === 'principal';
    const isFacultyPortal = targetRole === 'faculty';
    const isStudentPortal = targetRole === 'student';
    const isParentPortal = targetRole === 'parent';
    const isAccountantPortal = targetRole === 'accountant';

    let isAuthorizedForPortal = false;
    if (targetRole === 'any') {
      isAuthorizedForPortal = true;
    } else if (isChairmanPortal && (user.role === 'chairman' || user.role === 'super_admin')) {
      isAuthorizedForPortal = true;
    } else if (isPrincipalPortal && (user.role === 'principal' || user.role === 'chairman' || user.role === 'super_admin')) {
      isAuthorizedForPortal = true;
    } else if (isFacultyPortal && user.role === 'faculty') {
      isAuthorizedForPortal = true;
    } else if (isStudentPortal && user.role === 'student') {
      isAuthorizedForPortal = true;
    } else if (isParentPortal && user.role === 'parent') {
      isAuthorizedForPortal = true;
    } else if (isAccountantPortal && (user.role === 'accountant' || user.role === 'chairman' || user.role === 'super_admin')) {
      isAuthorizedForPortal = true;
    }

    if (!isAuthorizedForPortal) {
      await this.logSecurityEvent({
        userId: user.id,
        eventType: 'LOGIN_PORTAL_MISMATCH',
        ipAddress,
        userAgent,
        details: { requestedPortal: targetRole, actualRole: user.role },
      });
      throw ApiError.unauthorized('Invalid login credentials or unauthorized access for this portal.');
    }

    // Check account lockout
    if (user.is_locked) {
      if (user.locked_until && new Date(user.locked_until) > new Date()) {
        const remainingMinutes = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
        throw ApiError.forbidden(`Account is temporarily locked due to multiple failed attempts. Please retry after ${remainingMinutes} minute(s).`);
      } else if (db.pool && user.locked_until) {
        // Lock has expired, unlock account
        await db.query(`UPDATE users SET is_locked = FALSE, locked_until = NULL, failed_login_attempts = 0 WHERE id = $1`, [user.id]);
        user.is_locked = false;
      } else {
        throw ApiError.forbidden('Account is locked by an administrator. Please contact your college administrator.');
      }
    }

    // Check active status
    if (!user.is_active) {
      throw ApiError.forbidden('Your account is currently suspended. Please contact institutional administration.');
    }

    // Verify Password against enforced lockout policy
    const policy = await getEnforcedAuthPolicies();
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      const failedCount = (user.failed_login_attempts || 0) + 1;
      let shouldLock = false;
      let lockUntil = null;

      if (failedCount >= policy.maxFailedAttempts) {
        shouldLock = true;
        lockUntil = new Date(Date.now() + policy.lockoutDurationMinutes * 60 * 1000);
      }

      if (db.pool) {
        try {
          await db.query(
            `UPDATE users SET failed_login_attempts = $1, is_locked = $2, locked_until = $3 WHERE id = $4`,
            [failedCount, shouldLock, lockUntil, user.id]
          );
        } catch {}
      }

      await this.logSecurityEvent({
        userId: user.id,
        eventType: 'LOGIN_FAILED',
        ipAddress,
        userAgent,
        details: { failedCount, isLockedNow: shouldLock },
      });

      if (shouldLock) {
        throw ApiError.forbidden('Maximum login attempts exceeded. Account has been locked for 30 minutes.');
      }

      throw ApiError.unauthorized('Invalid login credentials or unauthorized access for this portal.');
    }

    // Reset failed login attempts on successful password verification
    if (db.pool) {
      try {
        await db.query(
          `UPDATE users SET failed_login_attempts = 0, is_locked = FALSE, locked_until = NULL, last_login_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [user.id]
        );
      } catch {}
    }

    // Check if user is forced to reset password
    if (user.force_password_reset) {
      const resetToken = jwt.sign(
        { userId: user.id, email: user.email, forceReset: true },
        env.JWT_SECRET,
        { expiresIn: '15m' }
      );
      return {
        mustResetPassword: true,
        resetToken,
        message: 'Your account requires an immediate password update before proceeding.',
      };
    }

    // Check MFA requirement: enforce for MFA-enrolled accounts or when privileged MFA policy is enabled with a real factor/mailer
    const hasTotpFactor = Boolean(user.mfa_secret);
    const hasEmailMailer = Boolean(env.BREVO_API_KEY);
    const policyRequiresPrivilegedMfa = Boolean(policy.privilegedMfaRequired && (user.role === 'chairman' || user.role === 'principal'));
    const requiresMfa = Boolean(
      (user.mfa_enabled && (hasTotpFactor || hasEmailMailer)) ||
        (policyRequiresPrivilegedMfa && (hasTotpFactor || hasEmailMailer))
    );
    if (requiresMfa) {
      const otp =
        !env.isProduction && process.env.ALLOW_DEV_DEMO_OTP === 'true'
          ? '123456'
          : crypto.randomInt(100000, 999999).toString();
      const otpHashed = hashToken(otp);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      if (db.pool) {
        try {
          await db.query(
            `UPDATE users SET mfa_otp_hash = $1, mfa_otp_expires_at = $2 WHERE id = $3`,
            [otpHashed, expiresAt, user.id]
          );
        } catch {}
      }

      // Dispatch OTP via Brevo (only block on Email OTP if delivery actually succeeded or TOTP is configured)
      const mailResult = await sendTransactionalEmail({
        to: user.email,
        subject: `College Portal — Security MFA Code: ${otp}`,
        senderName: 'College Portal Security',
        htmlContent: `
          <div style="font-family: sans-serif; padding: 24px; max-width: 600px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 8px;">
            <h2 style="color: #1E3A8A; margin-top: 0;">Multi-Factor Authentication Verification</h2>
            <p>Hello <strong>${user.name}</strong>,</p>
            <p>A sign-in attempt was initiated for your privileged <strong>${user.role.toUpperCase()}</strong> portal.</p>
            <div style="background: #F1F5F9; padding: 18px; border-radius: 6px; text-align: center; margin: 24px 0;">
              <span style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #2563EB;">${otp}</span>
            </div>
            <p style="font-size: 14px; color: #64748B;">This code is valid for 10 minutes. Do not share this code with anyone.</p>
          </div>
        `,
      });

      const canCompleteMfa = hasTotpFactor || (mailResult?.success && !mailResult?.simulated);
      if (canCompleteMfa) {
        const mfaSessionToken = jwt.sign(
          { userId: user.id, email: user.email, pendingMfa: true },
          env.JWT_SECRET,
          { expiresIn: '10m' }
        );

        await this.logSecurityEvent({
          userId: user.id,
          eventType: 'MFA_DISPATCHED',
          ipAddress,
          userAgent,
          details: { method: hasTotpFactor ? 'TOTP_OR_EMAIL_OTP' : 'EMAIL_OTP' },
        });

        return {
          requireMfa: true,
          mfaToken: mfaSessionToken,
          maskedEmail: user.email.replace(/(.{2})(.*)(?=@)/, (gp1, gp2, gp3) => gp2 + '*'.repeat(gp3.length)),
          message: 'Security verification code has been dispatched to your official registered email.',
        };
      }
    }

    // Issue tokens & register canonical DB session
    const tokens = generateTokens(user);
    await recordLoginSession({
      userId: user.id,
      sessionId: tokens.sessionId,
      refreshToken: tokens.refreshToken,
      ipAddress,
      userAgent,
    });

    await this.logSecurityEvent({
      userId: user.id,
      eventType: 'LOGIN_SUCCESS',
      ipAddress,
      userAgent,
      details: { role: user.role },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        roleId: user.role_id,
        studentId: user.student_id,
        facultyId: user.faculty_id,
        isEmailVerified: user.is_email_verified,
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  /**
   * 1b. Google OAuth Institutional Login & Account Binding
   */
  static async googleLogin({ idToken, email, name, role, ipAddress, userAgent }) {
    const verifiedGoogleUser = await verifyFirebaseIdToken(idToken);
    const cleanEmail = verifiedGoogleUser.email.toLowerCase().trim();
    const displayName = verifiedGoogleUser.name || name || cleanEmail.split('@')[0];
    const targetRole = (role || 'student').toLowerCase().trim();

    let user = null;

    if (db.pool) {
      try {
        const query = `
          SELECT u.id, u.email, u.username, u.student_id, u.faculty_id, u.password_hash,
                 u.is_active, u.is_email_verified, u.is_locked, u.locked_until,
                 r.name as role, r.id as role_id,
                 COALESCE(sp.first_name || ' ' || sp.last_name, fp.first_name || ' ' || fp.last_name, ap.first_name || ' ' || ap.last_name, u.email) as name
          FROM users u
          JOIN roles r ON u.role_id = r.id
          LEFT JOIN student_profiles sp ON u.id = sp.user_id
          LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
          LEFT JOIN admin_profiles ap ON u.id = ap.user_id
          WHERE (u.email = $1 OR u.username = $1)
            AND u.is_deleted = FALSE
        `;
        const res = await db.query(query, [cleanEmail]);
        if (res.rows.length > 0) {
          user = res.rows[0];
        }
      } catch (dbErr) {
        // Fall back to dev accounts
      }
    }

    if (!user && !env.isProduction && !db.pool && DEV_MOCK_ACCOUNTS[cleanEmail]) {
      const dev = DEV_MOCK_ACCOUNTS[cleanEmail];
      user = {
        id: dev.id,
        email: dev.email,
        name: dev.name,
        student_id: dev.studentId,
        role: dev.role,
        role_id: dev.roleId,
        is_active: dev.isActive,
        is_email_verified: true,
      };
    }

    // If user is not found, auto-provision if student portal
    if (!user) {
      if (targetRole === 'student' && db.pool) {
        try {
          const studentRoleRes = await db.query("SELECT id FROM roles WHERE name = 'student' LIMIT 1");
          const roleId = studentRoleRes.rows[0]?.id || 5;
          const tempStudentId = 'STU-G-' + Math.floor(100000 + Math.random() * 900000);
          const uniqueUsername = `${cleanEmail.split('@')[0].slice(0, 40)}_${crypto.randomBytes(3).toString('hex')}`;
          const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

          const insertRes = await db.query(`
            INSERT INTO users (email, username, password_hash, role_id, student_id, is_active, is_email_verified)
            VALUES ($1, $2, $3, $4, $5, TRUE, TRUE)
            RETURNING id, email, username, student_id
          `, [cleanEmail, uniqueUsername, randomPasswordHash, roleId, tempStudentId]);

          const newUser = insertRes.rows[0];
          const nameParts = displayName.trim().split(/\s+/);
          await db.query(`
            INSERT INTO student_profiles (
              user_id, admission_number, roll_number, first_name, last_name, date_of_birth, primary_phone
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            ON CONFLICT DO NOTHING
          `, [
            newUser.id,
            tempStudentId,
            tempStudentId,
            nameParts[0] || 'Student',
            nameParts.slice(1).join(' ') || 'User',
            '2005-01-01',
            '0000000000',
          ]);

          user = {
            id: newUser.id,
            email: newUser.email,
            name: displayName,
            student_id: tempStudentId,
            role: 'student',
            role_id: roleId,
            is_active: true,
            is_email_verified: true,
          };
        } catch (provErr) {
          throw ApiError.unauthorized(`No registered college account found for ${cleanEmail}. Please sign in with your institutional email.`);
        }
      } else {
        throw ApiError.unauthorized(`No registered account found for ${cleanEmail} under the ${targetRole} portal. Please ensure you are authorized or register your email.`);
      }
    }

    if (!user.is_active) {
      throw ApiError.forbidden('Your account is currently suspended. Please contact institutional administration.');
    }

    // Role portal validation
    const userRole = (user.role || '').toLowerCase();
    if (targetRole !== 'student' && userRole !== targetRole && userRole !== 'super_admin' && userRole !== 'chairman') {
      throw ApiError.unauthorized(`This Google account is registered as '${userRole}', but you are logging into the '${targetRole}' portal.`);
    }

    // Issue tokens & register canonical DB session
    const tokens = generateTokens(user);
    await recordLoginSession({
      userId: user.id,
      sessionId: tokens.sessionId,
      refreshToken: tokens.refreshToken,
      ipAddress,
      userAgent,
    });

    await this.logSecurityEvent({
      userId: user.id,
      eventType: 'GOOGLE_LOGIN_SUCCESS',
      ipAddress,
      userAgent,
      details: { role: user.role, email: cleanEmail },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        roleId: user.role_id,
        studentId: user.student_id,
        facultyId: user.faculty_id,
        isEmailVerified: user.is_email_verified,
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  /**
   * 2. Verify MFA OTP for Chairman & Principal
   */
  static async verifyMfa({ mfaToken, otp, ipAddress, userAgent }) {
    if (!mfaToken || !otp) {
      throw ApiError.badRequest('MFA token and 6-digit verification code are required.');
    }

    let decoded;
    try {
      decoded = jwt.verify(mfaToken, env.JWT_SECRET);
      if (!decoded.pendingMfa || !decoded.userId) {
        throw new Error('Invalid MFA token state');
      }
    } catch {
      throw ApiError.unauthorized('MFA verification session has expired. Please sign in again.');
    }

    const otpHashed = hashToken(otp.trim());
    let user = null;

    if (db.pool) {
      const query = `
        SELECT u.id, u.email, u.password_hash, u.is_active, u.is_email_verified,
               u.mfa_otp_hash, u.mfa_otp_expires_at, u.mfa_secret, u.mfa_method, u.mfa_enabled,
               r.name as role, r.id as role_id,
               COALESCE(sp.first_name || ' ' || sp.last_name, fp.first_name || ' ' || fp.last_name, ap.first_name || ' ' || ap.last_name, u.email) as name
        FROM users u
        JOIN roles r ON u.role_id = r.id
        LEFT JOIN student_profiles sp ON u.id = sp.user_id
        LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
        LEFT JOIN admin_profiles ap ON u.id = ap.user_id
        WHERE u.id = $1
      `;
      const res = await db.query(query, [decoded.userId]);
      if (res.rows.length > 0) user = res.rows[0];
    }

    if (!user && !env.isProduction && !db.pool) {
      // Offline dev mock only
      const dev = Object.values(DEV_MOCK_ACCOUNTS).find((a) => a.id === decoded.userId);
      if (dev && process.env.ALLOW_DEV_DEMO_OTP === 'true' && otp === '123456') {
        user = {
          id: dev.id,
          email: dev.email,
          name: dev.name,
          role: dev.role,
          role_id: dev.roleId,
          is_email_verified: true,
        };
      }
    }

    if (!user) {
      throw ApiError.unauthorized('Invalid verification session.');
    }

    // Verify single-use Email OTP hash, Authenticator TOTP secret, or hashed single-use MFA recovery code
    const cleanOtp = otp.trim();
    let verified = false;
    if (user.mfa_otp_hash && user.mfa_otp_hash === otpHashed) {
      if (user.mfa_otp_expires_at && new Date(user.mfa_otp_expires_at) < new Date()) {
        throw ApiError.unauthorized('Verification code has expired. Please log in again.');
      }
      verified = true;
    }

    if (!verified && user.mfa_secret && verifyTotpCode(user.mfa_secret, cleanOtp)) {
      verified = true;
    }

    if (!verified && db.pool) {
      // Support hashed single-use MFA recovery codes
      const rcHash = hashToken(`${user.id}:${cleanOtp.toUpperCase()}`);
      const rcRes = await db.query(
        `UPDATE mfa_recovery_codes SET used_at = CURRENT_TIMESTAMP
         WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL RETURNING id`,
        [user.id, rcHash]
      );
      if (rcRes.rows.length > 0) verified = true;
    }

    if (!verified) {
      await this.logSecurityEvent({
        userId: user.id,
        eventType: 'MFA_FAILED',
        ipAddress,
        userAgent,
      });
      throw ApiError.unauthorized('Invalid or expired MFA verification code.');
    }

    if (db.pool) {
      await db.query(`UPDATE users SET mfa_otp_hash = NULL, mfa_otp_expires_at = NULL WHERE id = $1`, [user.id]);
    }

    const tokens = generateTokens(user);
    await recordLoginSession({
      userId: user.id,
      sessionId: tokens.sessionId,
      refreshToken: tokens.refreshToken,
      ipAddress,
      userAgent,
    });

    await this.logSecurityEvent({
      userId: user.id,
      eventType: 'MFA_VERIFIED',
      ipAddress,
      userAgent,
      details: { role: user.role },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        roleId: user.role_id,
        isEmailVerified: user.is_email_verified,
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  /**
   * 3. Forgot Password Request
   */
  static async forgotPassword({ identifier, ipAddress, userAgent }) {
    if (!identifier) {
      throw ApiError.badRequest('Identifier or registered email is required.');
    }

    const clean = identifier.toLowerCase().trim();
    let user = null;

    if (db.pool) {
      try {
        const query = `
          SELECT id, email, is_active FROM users
          WHERE (email = $1 OR username = $1 OR student_id = $1 OR faculty_id = $1)
            AND is_deleted = FALSE
        `;
        const res = await db.query(query, [clean]);
        if (res.rows.length > 0) user = res.rows[0];
      } catch {}
    }

    // Generic safe response to prevent enumeration
    const genericResponse = {
      success: true,
      message: 'If an account exists with the provided information, password reset instructions have been sent.',
    };

    if (!user || !user.is_active) {
      return genericResponse;
    }

    // Generate token
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHashed = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    if (db.pool) {
      try {
        // Invalidate previous reset tokens for this user
        await db.query(`UPDATE password_reset_tokens SET is_used = TRUE WHERE user_id = $1`, [user.id]);
        await db.query(
          `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, ip_address)
           VALUES ($1, $2, $3, $4)`,
          [user.id, tokenHashed, expiresAt, ipAddress || null]
        );
      } catch {}
    }

    const resetUrl = `${env.FRONTEND_URL || 'https://inter-i-ii.vercel.app'}/reset-password?token=${rawToken}`;

    await sendTransactionalEmail({
      to: user.email,
      subject: 'Apex College Portal — Password Reset Request',
      senderName: 'Apex College Security',
      htmlContent: `
        <div style="font-family: sans-serif; padding: 24px; max-width: 600px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 8px;">
          <h2 style="color: #1E3A8A; margin-top: 0;">Password Reset Instructions</h2>
          <p>We received a request to reset your password for your Apex College Portal account.</p>
          <div style="margin: 28px 0; text-align: center;">
            <a href="${resetUrl}" style="background: #2563EB; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; display: inline-block;">
              Reset My Password
            </a>
          </div>
          <p style="font-size: 14px; color: #64748B;">This link is valid for 1 hour. If you did not make this request, please contact security immediately.</p>
          <p style="font-size: 12px; color: #94A3B8; margin-top: 24px;">Apex Intermediate & Degree College • Institutional Security Governance</p>
        </div>
      `,
    });

    await this.logSecurityEvent({
      userId: user.id,
      eventType: 'PASSWORD_RESET_REQUESTED',
      ipAddress,
      userAgent,
    });

    return genericResponse;
  }

  /**
   * 4. Reset Password with Single-Use Token
   */
  static async resetPassword({ token, newPassword, confirmPassword, ipAddress, userAgent }) {
    if (!token || !newPassword || !confirmPassword) {
      throw ApiError.badRequest('Reset token, new password, and password confirmation are required.');
    }

    if (newPassword !== confirmPassword) {
      throw ApiError.badRequest('New password and confirm password do not match.');
    }

    const validation = validatePassword(newPassword);
    if (!validation.isValid) {
      throw ApiError.badRequest(validation.errors[0] || 'Password does not satisfy policy requirements.');
    }

    const tokenHashed = hashToken(token.trim());
    let tokenRecord = null;

    if (db.pool) {
      const query = `
        SELECT prt.id, prt.user_id, prt.expires_at, prt.is_used, u.email
        FROM password_reset_tokens prt
        JOIN users u ON prt.user_id = u.id
        WHERE prt.token_hash = $1
      `;
      const res = await db.query(query, [tokenHashed]);
      if (res.rows.length > 0) tokenRecord = res.rows[0];
    }

    if (!tokenRecord && !env.isProduction && !db.pool && token === 'demo-reset-token') {
      tokenRecord = {
        id: 'mock-token-id',
        user_id: 'f8d1e2a3-0000-4000-a000-000000000002',
        email: 'student@collegeportal.edu',
        expires_at: new Date(Date.now() + 3600000),
        is_used: false,
      };
    }

    if (!tokenRecord) {
      throw ApiError.badRequest('Invalid or unrecognized password reset link.');
    }

    if (tokenRecord.is_used) {
      throw ApiError.badRequest('This password reset link has already been used.');
    }

    if (new Date(tokenRecord.expires_at) < new Date()) {
      throw ApiError.badRequest('This password reset link has expired. Please request a new one.');
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    if (db.pool) {
      await db.query(
        `UPDATE users
         SET password_hash = $1, password_changed_at = CURRENT_TIMESTAMP, force_password_reset = FALSE,
             is_locked = FALSE, failed_login_attempts = 0, session_invalidated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [newPasswordHash, tokenRecord.user_id]
      );
      await db.query(`UPDATE password_reset_tokens SET is_used = TRUE, used_at = CURRENT_TIMESTAMP WHERE id = $1`, [tokenRecord.id]);
      await db.query(`UPDATE user_tokens SET is_revoked = TRUE, logout_at = CURRENT_TIMESTAMP WHERE user_id = $1`, [tokenRecord.user_id]);
      cache.del(`auth_user_${tokenRecord.user_id}`);
    }

    // Send confirmation email
    await sendTransactionalEmail({
      to: tokenRecord.email,
      subject: 'Apex College Portal — Password Changed Successfully',
      senderName: 'Apex College Security',
      htmlContent: `
        <div style="font-family: sans-serif; padding: 24px; max-width: 600px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 8px;">
          <h2 style="color: #10B981; margin-top: 0;">Password Successfully Updated</h2>
          <p>Your password for the Apex College Portal was changed successfully.</p>
          <p>If you did not perform this action, please alert the college IT department immediately.</p>
          <p style="font-size: 12px; color: #94A3B8; margin-top: 24px;">Apex Intermediate & Degree College • Institutional Security Governance</p>
        </div>
      `,
    });

    await this.logSecurityEvent({
      userId: tokenRecord.user_id,
      eventType: 'PASSWORD_RESET_SUCCESS',
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      message: 'Password has been updated successfully. You may now sign in with your new password.',
    };
  }

  /**
   * 5. Authenticated Change Password
   */
  static async changePassword({ userId, currentPassword, newPassword, confirmPassword, ipAddress, userAgent }) {
    if (!currentPassword || !newPassword || !confirmPassword) {
      throw ApiError.badRequest('Current password, new password, and confirmation are required.');
    }

    if (newPassword !== confirmPassword) {
      throw ApiError.badRequest('New password and confirm password do not match.');
    }

    if (currentPassword === newPassword) {
      throw ApiError.badRequest('New password cannot be the same as your current password.');
    }

    const validation = validatePassword(newPassword);
    if (!validation.isValid) {
      throw ApiError.badRequest(validation.errors[0] || 'New password does not satisfy security policy.');
    }

    let user = null;
    if (db.pool) {
      const res = await db.query(`SELECT id, email, password_hash FROM users WHERE id = $1`, [userId]);
      if (res.rows.length > 0) user = res.rows[0];
    }

    if (!user) {
      const dev = Object.values(DEV_MOCK_ACCOUNTS).find((a) => a.id === userId);
      if (dev) {
        user = { id: dev.id, email: dev.email, password_hash: dev.passwordHash };
      }
    }

    if (!user) {
      throw ApiError.unauthorized('User not found.');
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      await this.logSecurityEvent({
        userId,
        eventType: 'PASSWORD_CHANGE_FAILED',
        ipAddress,
        userAgent,
        details: { reason: 'INCORRECT_CURRENT_PASSWORD' },
      });
      throw ApiError.badRequest('Current password entered is incorrect.');
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    if (db.pool) {
      await db.query(
        `UPDATE users
         SET password_hash = $1, password_changed_at = CURRENT_TIMESTAMP, force_password_reset = FALSE
         WHERE id = $2`,
        [newPasswordHash, userId]
      );
    }

    await sendTransactionalEmail({
      to: user.email,
      subject: 'Apex College Portal — Security Notice: Password Changed',
      senderName: 'Apex College Security',
      htmlContent: `
        <div style="font-family: sans-serif; padding: 24px; max-width: 600px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 8px;">
          <h2 style="color: #10B981; margin-top: 0;">Password Changed Successfully</h2>
          <p>Your password was updated from an active session.</p>
          <p style="font-size: 14px; color: #64748B;">Date & Time: ${new Date().toUTCString()}</p>
          <p style="font-size: 12px; color: #94A3B8; margin-top: 24px;">Apex Intermediate & Degree College • Institutional Security Governance</p>
        </div>
      `,
    });

    await this.logSecurityEvent({
      userId,
      eventType: 'PASSWORD_CHANGED',
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      message: 'Password changed successfully.',
    };
  }

  /**
   * 6. Verify Email Address Token
   */
  static async verifyEmail({ token, ipAddress, userAgent }) {
    if (!token) throw ApiError.badRequest('Verification token is required.');

    const tokenHashed = hashToken(token.trim());
    let record = null;

    if (db.pool) {
      const res = await db.query(
        `SELECT evt.id, evt.user_id, evt.expires_at, evt.is_used, u.email
         FROM email_verification_tokens evt
         JOIN users u ON evt.user_id = u.id
         WHERE evt.token_hash = $1`,
        [tokenHashed]
      );
      if (res.rows.length > 0) record = res.rows[0];
    }

    if (!record) {
      throw ApiError.badRequest('Invalid or unrecognized email verification link.');
    }

    if (record.is_used) {
      return { success: true, message: 'Email address has already been verified.' };
    }

    if (new Date(record.expires_at) < new Date()) {
      throw ApiError.badRequest('Verification link has expired. Please request a new verification email.');
    }

    if (db.pool) {
      await db.query(`UPDATE users SET is_email_verified = TRUE WHERE id = $1`, [record.user_id]);
      await db.query(`UPDATE email_verification_tokens SET is_used = TRUE, used_at = CURRENT_TIMESTAMP WHERE id = $1`, [record.id]);
    }

    await this.logSecurityEvent({
      userId: record.user_id,
      eventType: 'EMAIL_VERIFIED',
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      message: 'Email address verified successfully. You may now access all portal features.',
    };
  }

  /**
   * 7. Resend Email Verification
   */
  static async resendVerification({ identifier, ipAddress, userAgent }) {
    if (!identifier) throw ApiError.badRequest('Registered email or identifier is required.');

    const clean = identifier.toLowerCase().trim();
    let user = null;

    if (db.pool) {
      const res = await db.query(`SELECT id, email, is_email_verified FROM users WHERE email = $1 OR username = $1`, [clean]);
      if (res.rows.length > 0) user = res.rows[0];
    }

    if (!user || user.is_email_verified) {
      return { success: true, message: 'If an unverified account exists, a verification link has been resent.' };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHashed = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    if (db.pool) {
      await db.query(
        `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, tokenHashed, expiresAt]
      );
    }

    const verifyUrl = `${env.FRONTEND_URL || 'https://inter-i-ii.vercel.app'}/verify-email?token=${rawToken}`;

    await sendTransactionalEmail({
      to: user.email,
      subject: 'Apex College Portal — Verify Your Email Address',
      senderName: 'Apex College Admissions',
      htmlContent: `
        <div style="font-family: sans-serif; padding: 24px; max-width: 600px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 8px;">
          <h2 style="color: #1E3A8A; margin-top: 0;">Email Verification Required</h2>
          <p>Please click the button below to verify your institutional email address:</p>
          <div style="margin: 28px 0; text-align: center;">
            <a href="${verifyUrl}" style="background: #2563EB; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; display: inline-block;">
              Verify Email Address
            </a>
          </div>
          <p style="font-size: 12px; color: #94A3B8;">Link is valid for 24 hours.</p>
        </div>
      `,
    });

    return { success: true, message: 'Verification email resent successfully.' };
  }
}

export default AuthService;
