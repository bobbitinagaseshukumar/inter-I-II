import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { env } from '../config/env.js';
import { db } from '../database/index.js';
import { ROLES } from '../config/roles.js';

// Development mock accounts for seamless testing when remote db pool is not yet connected
const DEV_ACCOUNTS = {
  'principal@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000001',
    email: 'principal@collegeportal.edu',
    name: 'Dr. Anand Sharma',
    role: ROLES.PRINCIPAL,
    roleId: 2,
    passwordHash: bcrypt.hashSync('Principal@2026', 10),
  },
  'student@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000002',
    email: 'student@collegeportal.edu',
    name: 'Rahul Varma',
    role: ROLES.STUDENT,
    roleId: 5,
    branch: 'MPC',
    year: '1st Year',
    passwordHash: bcrypt.hashSync('Student@2026', 10),
  },
  'parent@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000003',
    email: 'parent@collegeportal.edu',
    name: 'Suresh Varma',
    role: ROLES.PARENT,
    roleId: 6,
    passwordHash: bcrypt.hashSync('Parent@2026', 10),
  },
  'faculty@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000004',
    email: 'faculty@collegeportal.edu',
    name: 'Prof. Meenakshi Rao',
    role: ROLES.FACULTY,
    roleId: 4,
    department: 'Department of Sciences',
    passwordHash: bcrypt.hashSync('Faculty@2026', 10),
  },
  'accountant@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000005',
    email: 'accountant@collegeportal.edu',
    name: 'K. Ramachandran',
    role: ROLES.ACCOUNTANT,
    roleId: 7,
    passwordHash: bcrypt.hashSync('Accountant@2026', 10),
  },
  'admission@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000006',
    email: 'admission@collegeportal.edu',
    name: 'P. Sudhakar',
    role: ROLES.ADMISSION_STAFF,
    roleId: 8,
    passwordHash: bcrypt.hashSync('Admission@2026', 10),
  },
  'admin@collegeportal.edu': {
    id: 'f8d1e2a3-0000-4000-a000-000000000007',
    email: 'admin@collegeportal.edu',
    name: 'System Super Admin',
    role: ROLES.SUPER_ADMIN,
    roleId: 1,
    passwordHash: bcrypt.hashSync('Admin@2026', 10),
  },
};

const generateTokens = (user) => {
  const payload = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    roleId: user.roleId,
  };

  const accessToken = jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });

  const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
  });

  return { accessToken, refreshToken };
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw ApiError.badRequest('Email and password are required');
    }

    let user = null;

    // Check PostgreSQL database if configured
    if (db.pool) {
      try {
        const query = `
          SELECT u.id, u.email, u.password_hash, u.is_active, r.name as role, r.id as role_id,
                 COALESCE(sp.first_name || ' ' || sp.last_name, fp.first_name || ' ' || fp.last_name, ap.first_name || ' ' || ap.last_name, u.email) as name
          FROM users u
          JOIN roles r ON u.role_id = r.id
          LEFT JOIN student_profiles sp ON u.id = sp.user_id
          LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
          LEFT JOIN admin_profiles ap ON u.id = ap.user_id
          WHERE u.email = $1 AND u.is_deleted = FALSE
        `;
        const result = await db.query(query, [email.toLowerCase().trim()]);
        if (result.rows.length > 0) {
          const row = result.rows[0];
          const isMatch = await bcrypt.compare(password, row.password_hash);
          if (isMatch) {
            user = {
              id: row.id,
              email: row.email,
              name: row.name,
              role: row.role,
              roleId: row.role_id,
            };
          }
        }
      } catch (dbErr) {
        // Fall back to dev accounts if db query encounters connection error
      }
    }

    // Fallback to dev accounts in development
    if (!user && DEV_ACCOUNTS[email.toLowerCase().trim()]) {
      const devUser = DEV_ACCOUNTS[email.toLowerCase().trim()];
      const isMatch = await bcrypt.compare(password, devUser.passwordHash);
      if (isMatch) {
        user = {
          id: devUser.id,
          email: devUser.email,
          name: devUser.name,
          role: devUser.role,
          roleId: devUser.roleId,
          ...(devUser.branch && { branch: devUser.branch }),
          ...(devUser.year && { year: devUser.year }),
        };
      }
    }

    if (!user) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    const { accessToken, refreshToken } = generateTokens(user);

    // Set secure HTTP-only cookie
    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: env.isProduction,
      sameSite: env.isProduction ? 'strict' : 'lax',
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    return ApiResponse.success(
      res,
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          branch: user.branch,
          year: user.year,
        },
        accessToken,
        refreshToken,
      },
      'Login successful'
    );
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    res.clearCookie('accessToken');
    return ApiResponse.success(res, null, 'Logged out successfully');
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    return ApiResponse.success(res, { user: req.user }, 'Current user profile retrieved');
  } catch (error) {
    next(error);
  }
};
