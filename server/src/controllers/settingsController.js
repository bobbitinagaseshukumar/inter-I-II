import { ApiResponse } from '../utils/apiResponse.js';
import { db } from '../database/index.js';

const DEFAULT_SETTINGS = {
  collegeName: 'Savitribai Phule & Dr. B.R. Ambedkar Memorial Junior College',
  tagline: 'Fostering Excellence, Equality & Scientific Temper in Intermediate Education',
  code: 'SPAM-JC-2026',
  address: 'College Road, Vidya Nagar, Academic District',
  phone: '+91 98765 43210',
  email: 'principal@collegeportal.edu',
  website: 'https://collegeportal.edu',
  principalName: 'Dr. Anand Sharma, M.Sc., Ph.D.',
  principalMessage: 'Welcome to our premier institution. We are committed to academic rigor, personal character, and holistic development for 1st-year and 2nd-year students.',
  academicYear: '2026-2027',
  activeYears: ['1st Year', '2nd Year'],
};

export const getPublicSettings = async (req, res, next) => {
  try {
    if (db.pool) {
      try {
        const query = 'SELECT * FROM college_settings ORDER BY id ASC LIMIT 1';
        const result = await db.query(query);
        if (result.rows.length > 0) {
          const row = result.rows[0];
          return ApiResponse.success(res, {
            collegeName: row.college_name,
            tagline: row.tagline,
            code: row.code,
            address: row.address,
            phone: row.phone,
            email: row.email,
            website: row.website,
            principalName: row.principal_name,
            principalMessage: row.principal_message,
            academicYear: '2026-2027',
            activeYears: ['1st Year', '2nd Year'],
          });
        }
      } catch (dbErr) {
        // Fallback to default
      }
    }
    return ApiResponse.success(res, DEFAULT_SETTINGS, 'College settings retrieved');
  } catch (error) {
    next(error);
  }
};
