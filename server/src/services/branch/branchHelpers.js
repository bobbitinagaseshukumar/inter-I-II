import { query } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';

export const invalidateBranchCaches = () => {
  cache.invalidatePrefix('branches:');
  cache.invalidatePrefix('public:');
  cache.invalidatePrefix('academic-years:');
};

export const resolveAcademicYearId = async (client, requestedYearId = null) => {
  const runner = client || { query };
  if (requestedYearId) {
    const res = await runner.query(
      'SELECT id, name, code, start_date, end_date, status, is_current FROM academic_years WHERE id = $1',
      [Number(requestedYearId)]
    );
    if (!res.rows.length) {
      throw ApiError.notFound('Academic year not found', 'ACADEMIC_YEAR_NOT_FOUND');
    }
    return res.rows[0];
  }

  const cur = await runner.query(
    `SELECT id, name, code, start_date, end_date, status, is_current
     FROM academic_years
     WHERE COALESCE(is_archived, FALSE) = FALSE
     ORDER BY is_current DESC, CASE WHEN status = 'ACTIVE' THEN 0 ELSE 1 END, id DESC
     LIMIT 1`
  );
  return cur.rows[0] || null;
};

export const ensureBranchExists = async (client, branchId, { allowArchived = true } = {}) => {
  const runner = client || { query };
  const id = Number(branchId);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Valid integer branchId is required', 'INVALID_BRANCH_ID');
  }

  const res = await runner.query(
    `SELECT b.*, c.name AS institution_name, c.code AS institution_code,
            d.name AS department_name, co.name AS course_name
     FROM branches b
     LEFT JOIN colleges c ON c.id = COALESCE(b.institution_id, 1)
     LEFT JOIN departments d ON d.id = b.department_id
     LEFT JOIN courses co ON co.id = b.course_id
     WHERE b.id = $1`,
    [id]
  );

  if (!res.rows.length) {
    throw ApiError.notFound('Branch not found', 'BRANCH_NOT_FOUND');
  }
  const branch = res.rows[0];
  if (!allowArchived && branch.is_deleted) {
    throw ApiError.badRequest('Branch is archived. Restore it before modifying.', 'BRANCH_ARCHIVED');
  }
  return branch;
};

export const syncAcademicYearBranches = async (
  client,
  { branchId, academicYearId, isActive, totalCapacity, coordinatorId = null, coordinatorName = null, coursesConfig = {} }
) => {
  await client.query(
    `INSERT INTO academic_year_branches (
       academic_year_id, branch_id, is_active, coordinator_id, coordinator_name, section_capacity, courses_config
     ) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (academic_year_id, branch_id)
     DO UPDATE SET
       is_active = EXCLUDED.is_active,
       coordinator_id = COALESCE(EXCLUDED.coordinator_id, academic_year_branches.coordinator_id),
       coordinator_name = COALESCE(EXCLUDED.coordinator_name, academic_year_branches.coordinator_name),
       section_capacity = EXCLUDED.section_capacity,
       courses_config = COALESCE(EXCLUDED.courses_config, academic_year_branches.courses_config),
       updated_at = CURRENT_TIMESTAMP`,
    [
      Number(academicYearId),
      Number(branchId),
      Boolean(isActive),
      coordinatorId || null,
      coordinatorName || null,
      Number(totalCapacity ?? 120),
      JSON.stringify(coursesConfig || {}),
    ]
  );
};

export const fetchActiveEnrollmentCount = async (client, branchId, academicYearId = null) => {
  const runner = client || { query };
  const params = [Number(branchId)];
  let yearFilter = '';
  if (academicYearId) {
    params.push(Number(academicYearId));
    yearFilter = ' AND academic_year_id = $2';
  }
  const res = await runner.query(
    `SELECT COUNT(*)::int AS cnt
     FROM student_enrollments
     WHERE branch_id = $1
       AND COALESCE(LOWER(status), 'active') NOT IN ('withdrawn', 'cancelled', 'deleted', 'transferred')
       ${yearFilter}`,
    params
  );
  return res.rows[0]?.cnt || 0;
};
