import { AuthService } from '../services/auth.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { db } from '../database/index.js';

export const login = async (req, res, next) => {
  try {
    const { email, identifier, password, role } = req.body;
    const ipAddress = req.ip || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    const result = await AuthService.login({
      identifier: identifier || email,
      password,
      role,
      ipAddress,
      userAgent,
    });

    if (result.requireMfa) {
      return res.status(200).json(
        new ApiResponse(200, result, 'Multi-factor authentication required. Security code sent to registered email.')
      );
    }

    if (result.mustResetPassword) {
      return res.status(200).json(
        new ApiResponse(200, result, 'Password reset is required for this account.')
      );
    }

    return res.status(200).json(
      new ApiResponse(200, result, 'Authentication successful.')
    );
  } catch (err) {
    next(err);
  }
};

export const googleLogin = async (req, res, next) => {
  try {
    const { idToken, email, name, role } = req.body;
    const ipAddress = req.ip || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    const result = await AuthService.googleLogin({
      idToken,
      email,
      name,
      role,
      ipAddress,
      userAgent,
    });

    return res.status(200).json(
      new ApiResponse(200, result, 'Google authentication successful.')
    );
  } catch (err) {
    next(err);
  }
};

export const verifyMfa = async (req, res, next) => {
  try {
    const { mfaToken, otp } = req.body;
    const ipAddress = req.ip || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    const result = await AuthService.verifyMfa({
      mfaToken,
      otp,
      ipAddress,
      userAgent,
    });

    return res.status(200).json(
      new ApiResponse(200, result, 'MFA code verified successfully.')
    );
  } catch (err) {
    next(err);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const ipAddress = req.ip || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    const result = await AuthService.forgotPassword({
      identifier: email,
      ipAddress,
      userAgent,
    });

    return res.status(200).json(
      new ApiResponse(200, result, result.message)
    );
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword, confirmPassword } = req.body;
    const ipAddress = req.ip || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    const result = await AuthService.resetPassword({
      token,
      newPassword,
      confirmPassword,
      ipAddress,
      userAgent,
    });

    return res.status(200).json(
      new ApiResponse(200, result, result.message)
    );
  } catch (err) {
    next(err);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const { currentPassword, newPassword, confirmPassword } = req.body;
    const ipAddress = req.ip || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    const result = await AuthService.changePassword({
      userId,
      currentPassword,
      newPassword,
      confirmPassword,
      ipAddress,
      userAgent,
    });

    return res.status(200).json(
      new ApiResponse(200, result, result.message)
    );
  } catch (err) {
    next(err);
  }
};

export const verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.body;
    const ipAddress = req.ip || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    const result = await AuthService.verifyEmail({
      token,
      ipAddress,
      userAgent,
    });

    return res.status(200).json(
      new ApiResponse(200, result, result.message)
    );
  } catch (err) {
    next(err);
  }
};

export const resendVerification = async (req, res, next) => {
  try {
    const { email } = req.body;
    const ipAddress = req.ip || req.headers['x-forwarded-for'];
    const userAgent = req.headers['user-agent'];

    const result = await AuthService.resendVerification({
      identifier: email,
      ipAddress,
      userAgent,
    });

    return res.status(200).json(
      new ApiResponse(200, result, result.message)
    );
  } catch (err) {
    next(err);
  }
};

export const logout = async (req, res) => {
  const userId = req.user?.userId || req.user?.id;
  const sid = req.user?.sid || null;
  if (db.pool && userId) {
    try {
      if (sid) {
        await db.query(`UPDATE user_tokens SET is_revoked = TRUE, logout_at = CURRENT_TIMESTAMP WHERE session_id = $1 AND user_id = $2`, [sid, userId]);
      } else {
        await db.query(`UPDATE user_tokens SET is_revoked = TRUE, logout_at = CURRENT_TIMESTAMP WHERE user_id = $1`, [userId]);
        await db.query(`UPDATE users SET session_invalidated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId]);
      }
      const { cache } = await import('../utils/cache.js');
      cache.del(`auth_user_${userId}`);
    } catch {}
  }
  return res.status(200).json(
    new ApiResponse(200, null, 'Logged out successfully.')
  );
};

export const getMe = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user) {
      throw ApiError.unauthorized('Not authenticated.');
    }

    let fullUser = { ...user };
    if (db.pool) {
      try {
        const query = `
          SELECT u.id, u.email, u.student_id, u.faculty_id, u.is_active, u.is_email_verified,
                 r.name as role,
                 COALESCE(sp.first_name || ' ' || sp.last_name, fp.first_name || ' ' || fp.last_name, ap.first_name || ' ' || ap.last_name, u.email) as name
          FROM users u
          JOIN roles r ON u.role_id = r.id
          LEFT JOIN student_profiles sp ON u.id = sp.user_id
          LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
          LEFT JOIN admin_profiles ap ON u.id = ap.user_id
          WHERE u.id = $1
        `;
        const result = await db.query(query, [user.userId]);
        if (result.rows.length > 0) {
          fullUser = {
            userId: result.rows[0].id,
            email: result.rows[0].email,
            name: result.rows[0].name,
            role: result.rows[0].role,
            studentId: result.rows[0].student_id,
            facultyId: result.rows[0].faculty_id,
            isEmailVerified: result.rows[0].is_email_verified,
          };
        }
      } catch {}
    }

    return res.status(200).json(
      new ApiResponse(200, { user: fullUser }, 'User profile retrieved successfully.')
    );
  } catch (err) {
    next(err);
  }
};

export default {
  login,
  googleLogin,
  verifyMfa,
  forgotPassword,
  resetPassword,
  changePassword,
  verifyEmail,
  resendVerification,
  logout,
  getMe,
};
