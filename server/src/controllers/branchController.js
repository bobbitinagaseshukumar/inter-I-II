import { ApiResponse } from '../utils/apiResponse.js';
import { db } from '../database/index.js';

const INITIAL_BRANCHES = [
  {
    id: 1,
    code: 'MPC',
    name: 'Mathematics, Physics, Chemistry',
    description: 'Premier engineering and scientific foundation track for 1st & 2nd Year intermediate students.',
    seatCapacity: 120,
    isActive: true,
    subjects: ['Mathematics', 'Physics', 'Chemistry', 'English', 'Sanskrit/Telugu'],
  },
  {
    id: 2,
    code: 'BiPC',
    name: 'Biology, Physics, Chemistry',
    description: 'Premier medical, biotechnology, and life sciences foundation track.',
    seatCapacity: 120,
    isActive: true,
    subjects: ['Botany', 'Zoology', 'Physics', 'Chemistry', 'English', 'Sanskrit/Telugu'],
  },
  {
    id: 3,
    code: 'MA',
    name: 'Modern Arts & Humanities',
    description: 'Comprehensive humanities, economics, civics, and competitive civil services foundation track.',
    seatCapacity: 60,
    isActive: true,
    subjects: ['History', 'Economics', 'Civics', 'English', 'Second Language'],
  },
];

export const getBranches = async (req, res, next) => {
  try {
    if (db.pool) {
      try {
        const query = 'SELECT * FROM branches WHERE is_deleted = FALSE ORDER BY id ASC';
        const result = await db.query(query);
        if (result.rows.length > 0) {
          const branches = result.rows.map((row) => ({
            id: row.id,
            code: row.code,
            name: row.name,
            description: row.description,
            seatCapacity: row.seat_capacity,
            isActive: row.is_active,
          }));
          return ApiResponse.success(res, branches, 'Branches retrieved successfully');
        }
      } catch (dbErr) {
        // Fallback to initial branches
      }
    }
    return ApiResponse.success(res, INITIAL_BRANCHES, 'Branches retrieved successfully');
  } catch (error) {
    next(error);
  }
};
