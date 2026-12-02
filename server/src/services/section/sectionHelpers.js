import { query } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';

export const invalidateSectionCaches = () => {
  cache.invalidatePrefix('sections:');
  cache.invalidatePrefix('branches:');
  cache.invalidatePrefix('academic-years:');
};

export const resolveAcademicYear = async (client, requestedYearId = null) => {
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
  const res = await runner.query(
    `SELECT id, name, code, start_date, end_date, status, is_current
     FROM academic_years
     WHERE COALESCE(is_archived, FALSE) = FALSE
     ORDER BY is_current DESC, CASE WHEN status = 'ACTIVE' THEN 0 ELSE 1 END, id DESC
     LIMIT 1`
  );
  return res.rows[0] || null;
};

export const ensureSectionExists = async (client, sectionId, { allowArchived = true } = {}) => {
  const runner = client || { query };
  const id = Number(sectionId);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Valid integer sectionId is required', 'INVALID_SECTION_ID');
  }
  const res = await runner.query(
    `SELECT s.*, b.code AS branch_code, b.name AS branch_name, b.is_deleted AS branch_deleted,
            ay.name AS academic_year_name, ay.code AS academic_year_code,
            y.name AS study_year_name,
            sc.maximum_capacity, sc.minimum_enrollment_target, sc.admission_seat_capacity,
            sc.reserved_seat_capacity, sc.capacity_warning_threshold,
            c.room_number, c.building, c.floor, c.classroom_name, c.capacity AS room_capacity
     FROM sections s
     JOIN branches b ON b.id = s.branch_id
     LEFT JOIN academic_years ay ON ay.id = s.academic_year_id
     LEFT JOIN years y ON y.id = s.year_id
     LEFT JOIN section_configurations sc ON sc.section_id = s.id
     LEFT JOIN classrooms c ON c.id = s.classroom_id
     WHERE s.id = $1`,
    [id]
  );
  if (!res.rows.length) {
    throw ApiError.notFound('Section not found', 'SECTION_NOT_FOUND');
  }
  const sec = res.rows[0];
  if (!allowArchived && (sec.is_deleted || String(sec.status).toUpperCase() === 'ARCHIVED')) {
    throw ApiError.badRequest('Archived section cannot be modified directly. Restore it first.', 'SECTION_ARCHIVED');
  }
  return sec;
};

export const getSectionActiveStudentCount = async (client, sectionId, academicYearId = null) => {
  const runner = client || { query };
  const params = [Number(sectionId)];
  let yearFilter = '';
  if (academicYearId) {
    params.push(Number(academicYearId));
    yearFilter = ' AND academic_year_id = $2';
  }
  const res = await runner.query(
    `SELECT COUNT(*)::int AS cnt
     FROM student_enrollments
     WHERE section_id = $1
       AND LOWER(COALESCE(status, 'active')) = 'active'
       ${yearFilter}`,
    params
  );
  return res.rows[0]?.cnt || 0;
};

export const syncSectionAcrossTables = async (
  client,
  {
    sectionId,
    branchId,
    academicYearId,
    yearId = 1,
    sectionName,
    sectionCode,
    capacity,
    classroomId = null,
    classTeacherProfileId = null,
    classTeacherUserId = null,
    classTeacherName = null,
    isActive = true,
    status = 'ACTIVE',
    actorId = null,
  }
) => {
  if (!academicYearId) return;

  await client.query(
    `INSERT INTO branch_sections (
       branch_id, academic_year_id, section_id, year_id, classroom_id,
       section_code, section_name, capacity, class_teacher_id, class_teacher_name,
       is_active, status, created_by, updated_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13)
     ON CONFLICT (branch_id, academic_year_id, section_id)
     DO UPDATE SET
       year_id = EXCLUDED.year_id,
       classroom_id = COALESCE(EXCLUDED.classroom_id, branch_sections.classroom_id),
       section_code = EXCLUDED.section_code,
       section_name = EXCLUDED.section_name,
       capacity = EXCLUDED.capacity,
       class_teacher_id = COALESCE(EXCLUDED.class_teacher_id, branch_sections.class_teacher_id),
       class_teacher_name = COALESCE(EXCLUDED.class_teacher_name, branch_sections.class_teacher_name),
       is_active = EXCLUDED.is_active,
       status = EXCLUDED.status,
       updated_by = EXCLUDED.updated_by`,
    [
      branchId,
      academicYearId,
      sectionId,
      yearId || 1,
      classroomId,
      sectionCode,
      sectionName,
      Number(capacity || 60),
      classTeacherProfileId,
      classTeacherName,
      Boolean(isActive),
      String(status).toLowerCase(),
      actorId,
    ]
  );

  await client.query(
    `INSERT INTO academic_year_sections (
       academic_year_id, branch_id, section_id, is_active, student_capacity,
       class_teacher_id, class_teacher_name, classroom_id
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (academic_year_id, section_id)
     DO UPDATE SET
       is_active = EXCLUDED.is_active,
       student_capacity = EXCLUDED.student_capacity,
       class_teacher_id = COALESCE(EXCLUDED.class_teacher_id, academic_year_sections.class_teacher_id),
       class_teacher_name = COALESCE(EXCLUDED.class_teacher_name, academic_year_sections.class_teacher_name),
       classroom_id = COALESCE(EXCLUDED.classroom_id, academic_year_sections.classroom_id)`,
    [
      academicYearId,
      branchId,
      sectionId,
      Boolean(isActive),
      Number(capacity || 60),
      classTeacherUserId,
      classTeacherName,
      classroomId,
    ]
  );
};

export const formatRollNumber = ({ prefix = '', separator = '-', number = 1, padding = 3, suffix = '' }) => {
  const numStr = String(number).padStart(Number(padding || 3), '0');
  const mid = prefix ? `${prefix}${separator ?? '-'}${numStr}` : numStr;
  return suffix ? `${mid}${separator ?? '-'}${suffix}` : mid;
};

/**
 * Concurrency-safe roll number generator using row-level FOR UPDATE lock.
 * Guarantees uniqueness across active roll numbers in the section scope even under parallel requests.
 */
export const generateNextRollNumberTx = async (client, { section, academicYearId }) => {
  const yearId = Number(academicYearId || section.academic_year_id);
  const branchId = Number(section.branch_id);
  const sectionId = Number(section.id);

  // Ensure sequence row exists before locking
  const defaultPrefix = `${section.branch_code || 'SEC'}-${String(section.name).replace(/\s+/g, '')}`;
  await client.query(
    `INSERT INTO section_roll_number_sequences (
       institution_id, academic_year_id, branch_id, section_id,
       prefix, separator, start_number, next_number, number_padding
     ) VALUES ($1,$2,$3,$4,$5,'-',1,1,3)
     ON CONFLICT (section_id, academic_year_id) DO NOTHING`,
    [section.institution_id || 1, yearId, branchId, sectionId, defaultPrefix]
  );

  // Lock row strictly within current transaction
  const seqRes = await client.query(
    `SELECT * FROM section_roll_number_sequences WHERE section_id = $1 AND academic_year_id = $2 FOR UPDATE`,
    [sectionId, yearId]
  );
  const seq = seqRes.rows[0];
  let candidateNum = Number(seq.next_number || seq.start_number || 1);
  let formatted = '';

  // Skip over any manually assigned roll numbers cleanly inside the lock
  for (let attempts = 0; attempts < 500; attempts++) {
    formatted = formatRollNumber({
      prefix: seq.prefix,
      separator: seq.separator,
      number: candidateNum,
      padding: seq.number_padding,
      suffix: seq.suffix,
    });
    const existsRes = await client.query(
      `SELECT 1 FROM student_enrollments
       WHERE academic_year_id = $1 AND branch_id = $2 AND section_id = $3
         AND roll_number = $4 AND LOWER(COALESCE(status,'active')) IN ('active', 'enrolled')
       UNION ALL
       SELECT 1 FROM student_profiles WHERE roll_number = $4
       LIMIT 1`,
      [yearId, branchId, sectionId, formatted]
    );
    if (!existsRes.rows.length) break;
    candidateNum++;
  }

  await client.query(
    `UPDATE section_roll_number_sequences SET next_number = $2 WHERE id = $1`,
    [seq.id, candidateNum + 1]
  );

  return formatted;
};
