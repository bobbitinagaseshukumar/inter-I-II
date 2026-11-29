/**
 * Student, Parent & Guardian Information Management Domain Service
 * Module 07: Centralized Profiles, Lifecycle Status, Identifiers, Relationships,
 *            Transfers, Year Progression, Documents, ID Cards, Certificates, Bulk Import & Audit
 */

import { query, withTransaction, isConfigured } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { FeeService } from './fee.service.js';

// =====================================================================
// IN-MEMORY DATA STORE FOR STANDALONE / TESTING OPERATION
// =====================================================================

const mockBranches = [
  { id: 1, name: 'MPC (Mathematics, Physics, Chemistry)', code: 'MPC' },
  { id: 2, name: 'BiPC (Biology, Physics, Chemistry)', code: 'BiPC' },
  { id: 3, name: 'MA (Mathematics, Arts)', code: 'MA' },
];

const mockYears = [
  { id: 1, name: '1st Year', year_number: 1 },
  { id: 2, name: '2nd Year', year_number: 2 },
];

const mockSections = [
  { id: 1, name: 'Section A', branch_id: 1, year_id: 1 },
  { id: 2, name: 'Section B', branch_id: 1, year_id: 1 },
  { id: 3, name: 'Section A', branch_id: 2, year_id: 1 },
  { id: 4, name: 'Section A', branch_id: 1, year_id: 2 },
  { id: 5, name: 'Section A', branch_id: 3, year_id: 1 },
];

// Seed initial student profiles
let mockStudents = [
  {
    id: 'stu-uuid-001',
    user_id: 'usr-stu-001',
    admission_number: 'ADM-2026-0001',
    roll_number: '26-MPC-A-01',
    first_name: 'Rahul',
    last_name: 'Sharma',
    full_name: 'Rahul Sharma',
    gender: 'Male',
    date_of_birth: '2009-04-12',
    blood_group: 'O+',
    nationality: 'Indian',
    category: 'General',
    primary_phone: '+91 98480 12345',
    college_email: 'rahul.sharma@student.intercollege.edu',
    emergency_contact: '+91 98480 99991',
    present_address: 'Flat 402, Sai Residency, Ameerpet, Hyderabad',
    permanent_address: 'Flat 402, Sai Residency, Ameerpet, Hyderabad',
    state: 'Telangana',
    district: 'Hyderabad',
    pin_code: '500016',
    previous_school: 'St. Paul High School, Hyderabad',
    tenth_gpa_or_marks: '94.5%',
    status: 'Active',
    admission_date: '2026-06-15',
    admission_category: 'Convenor / Merit',
    profile_photo_url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6',
    custom_fields: { bus_route: 'Route 12', hostel_resident: false },
    // Placement
    branch_id: 1,
    year_id: 1,
    section_id: 1,
    academic_year_id: 1,
    created_at: new Date('2026-06-15T09:00:00Z').toISOString(),
    updated_at: new Date('2026-06-15T09:00:00Z').toISOString(),
  },
  {
    id: 'stu-uuid-002',
    user_id: 'usr-stu-002',
    admission_number: 'ADM-2026-0002',
    roll_number: '26-BIPC-A-01',
    first_name: 'Ananya',
    last_name: 'Reddy',
    full_name: 'Ananya Reddy',
    gender: 'Female',
    date_of_birth: '2009-08-22',
    blood_group: 'B+',
    nationality: 'Indian',
    category: 'OBC',
    primary_phone: '+91 98480 23456',
    college_email: 'ananya.reddy@student.intercollege.edu',
    emergency_contact: '+91 98480 99992',
    present_address: 'Plot 88, Kakatiya Hills, Madhapur, Hyderabad',
    permanent_address: 'Plot 88, Kakatiya Hills, Madhapur, Hyderabad',
    state: 'Telangana',
    district: 'Hyderabad',
    pin_code: '500081',
    previous_school: 'Bhavans Sri Ramakrishna Vidyalaya',
    tenth_gpa_or_marks: '96.2%',
    status: 'Active',
    admission_date: '2026-06-16',
    admission_category: 'Convenor / Merit',
    profile_photo_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330',
    custom_fields: { bus_route: 'Route 04', hostel_resident: false },
    branch_id: 2,
    year_id: 1,
    section_id: 3,
    academic_year_id: 1,
    created_at: new Date('2026-06-16T10:00:00Z').toISOString(),
    updated_at: new Date('2026-06-16T10:00:00Z').toISOString(),
  },
  {
    id: 'stu-uuid-003',
    user_id: 'usr-stu-003',
    admission_number: 'ADM-2025-0088',
    roll_number: '25-MPC-A-15',
    first_name: 'Karthik',
    last_name: 'Verma',
    full_name: 'Karthik Verma',
    gender: 'Male',
    date_of_birth: '2008-11-05',
    blood_group: 'A+',
    nationality: 'Indian',
    category: 'General',
    primary_phone: '+91 98480 34567',
    college_email: 'karthik.verma@student.intercollege.edu',
    emergency_contact: '+91 98480 99993',
    present_address: 'H.No 12-4-55, Tarnaka, Secunderabad',
    permanent_address: 'H.No 12-4-55, Tarnaka, Secunderabad',
    state: 'Telangana',
    district: 'Hyderabad',
    pin_code: '500017',
    previous_school: 'Kendriya Vidyalaya, Picket',
    tenth_gpa_or_marks: '89.0%',
    status: 'Active',
    admission_date: '2025-06-10',
    admission_category: 'Convenor / Merit',
    profile_photo_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d',
    custom_fields: { bus_route: 'None', hostel_resident: true },
    branch_id: 1,
    year_id: 2,
    section_id: 4,
    academic_year_id: 1,
    created_at: new Date('2025-06-10T11:00:00Z').toISOString(),
    updated_at: new Date('2025-06-10T11:00:00Z').toISOString(),
  },
];

// Seed parents & guardians
let mockGuardians = [
  {
    id: 'grd-uuid-001',
    user_id: 'usr-grd-001',
    father_name: 'Vikram Sharma',
    father_occupation: 'Senior Software Architect',
    father_phone: '+91 98480 88801',
    mother_name: 'Sunita Sharma',
    mother_occupation: 'Senior Lecturer',
    mother_phone: '+91 98480 88802',
    email: 'vikram.sharma@example.com',
    address: 'Flat 402, Sai Residency, Ameerpet, Hyderabad',
    preferred_comm_channel: 'WhatsApp',
    annual_income: 1800000,
    created_at: new Date('2026-06-15T09:30:00Z').toISOString(),
  },
  {
    id: 'grd-uuid-002',
    user_id: 'usr-grd-002',
    father_name: 'Dr. Mohan Reddy',
    father_occupation: 'Chief Medical Officer',
    father_phone: '+91 98480 88803',
    mother_name: 'Dr. Padmaja Reddy',
    mother_occupation: 'Paediatrician',
    mother_phone: '+91 98480 88804',
    email: 'mohan.reddy@example.com',
    address: 'Plot 88, Kakatiya Hills, Madhapur, Hyderabad',
    preferred_comm_channel: 'SMS',
    annual_income: 3200000,
    created_at: new Date('2026-06-16T10:30:00Z').toISOString(),
  },
];

// Seed parent student relationships
let mockRelationships = [
  {
    id: 1,
    parent_id: 'grd-uuid-001',
    student_id: 'stu-uuid-001',
    relationship_type: 'Father',
    is_primary_contact: true,
    verification_status: 'verified',
    verified_at: new Date('2026-06-15T10:00:00Z').toISOString(),
    verified_by: 'usr-admin-001',
    verification_notes: 'Aadhaar identity matched with candidate 10th marksheet certificate.',
    created_at: new Date('2026-06-15T09:35:00Z').toISOString(),
  },
  {
    id: 2,
    parent_id: 'grd-uuid-002',
    student_id: 'stu-uuid-002',
    relationship_type: 'Father',
    is_primary_contact: true,
    verification_status: 'verified',
    verified_at: new Date('2026-06-16T11:00:00Z').toISOString(),
    verified_by: 'usr-admin-001',
    verification_notes: 'Phone verified through OTP and physical verification.',
    created_at: new Date('2026-06-16T10:35:00Z').toISOString(),
  },
];

// Identifiers
let mockIdentifiers = [
  {
    id: 1,
    student_id: 'stu-uuid-001',
    identifier_type: 'college_id_card',
    identifier_value: 'GJC-2026-001',
    issue_date: '2026-06-20',
    expiry_date: '2028-05-31',
    is_active: true,
  },
  {
    id: 2,
    student_id: 'stu-uuid-001',
    identifier_type: 'library_card',
    identifier_value: 'LIB-MPC-2026-001',
    issue_date: '2026-06-22',
    expiry_date: '2028-05-31',
    is_active: true,
  },
  {
    id: 3,
    student_id: 'stu-uuid-002',
    identifier_type: 'lab_id',
    identifier_value: 'BIO-LAB-2026-014',
    issue_date: '2026-06-25',
    expiry_date: '2028-05-31',
    is_active: true,
  },
];

// Status history
let mockStatusHistory = [
  {
    id: 1,
    student_id: 'stu-uuid-001',
    previous_status: 'Admitted',
    new_status: 'Active',
    reason: 'Document verification and tuition installment cleared.',
    changed_by: 'usr-admin-001',
    created_at: new Date('2026-06-15T11:00:00Z').toISOString(),
  },
  {
    id: 2,
    student_id: 'stu-uuid-002',
    previous_status: 'Admitted',
    new_status: 'Active',
    reason: 'Initial onboarding orientation attended.',
    changed_by: 'usr-admin-001',
    created_at: new Date('2026-06-16T12:00:00Z').toISOString(),
  },
];

// Documents
let mockDocuments = [
  {
    id: 'doc-uuid-001',
    student_id: 'stu-uuid-001',
    document_category: 'previous_education',
    document_title: 'SSC 10th Standard Marksheet',
    file_name: 'rahul_sharma_10th_marksheet.pdf',
    file_url: 'https://storage.supabase.co/v1/students/docs/rahul_sharma_10th_marksheet.pdf',
    mime_type: 'application/pdf',
    file_size_bytes: 1420500,
    is_restricted: false,
    verification_status: 'verified',
    notes: 'Original verified by Principal verification desk.',
    uploaded_at: new Date('2026-06-15T09:15:00Z').toISOString(),
  },
  {
    id: 'doc-uuid-002',
    student_id: 'stu-uuid-001',
    document_category: 'transfer_certificate',
    document_title: 'School Transfer Certificate',
    file_name: 'rahul_tc.pdf',
    file_url: 'https://storage.supabase.co/v1/students/docs/rahul_tc.pdf',
    mime_type: 'application/pdf',
    file_size_bytes: 875000,
    is_restricted: false,
    verification_status: 'verified',
    notes: 'No dues stamped by previous institution.',
    uploaded_at: new Date('2026-06-15T09:20:00Z').toISOString(),
  },
];

// Transfers
let mockTransferRequests = [];
let mockTransferHistory = [];

// Progression batches
let mockProgressionBatches = [];
let mockProgressionRecords = [];

// Correction requests
let mockCorrectionRequests = [];

// ID cards
let mockIdCards = [
  {
    id: 1,
    student_id: 'stu-uuid-001',
    card_number: 'IDC-2026-0001',
    academic_year_id: 1,
    issue_date: '2026-06-20',
    valid_until: '2028-05-31',
    qr_code_token: 'QR-IDC-stu-uuid-001-2026',
    status: 'active',
    reprint_count: 0,
  },
];

// Certificates
let mockCertificates = [];

// Portal access links
let mockPortalAccounts = [
  {
    id: 1,
    student_id: 'stu-uuid-001',
    user_id: 'usr-stu-001',
    portal_access_status: 'active',
    suspended_reason: null,
    last_login_at: new Date().toISOString(),
  },
  {
    id: 2,
    student_id: 'stu-uuid-002',
    user_id: 'usr-stu-002',
    portal_access_status: 'active',
    suspended_reason: null,
    last_login_at: new Date().toISOString(),
  },
  {
    id: 3,
    student_id: 'stu-uuid-003',
    user_id: 'usr-stu-003',
    portal_access_status: 'active',
    suspended_reason: null,
    last_login_at: new Date().toISOString(),
  },
];

// Audit logs
let mockAuditLogs = [];

// =====================================================================
// UTILITY FUNCTIONS & GENERATORS
// =====================================================================

function generateStudentAdmissionNumber() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ADM-${year}-${rand}`;
}

function generateConfigurableStudentId(formatOpts = {}) {
  const { prefix = 'COLLEGE', year = new Date().getFullYear(), branchCode = 'GEN', seq = 1 } = formatOpts;
  const padded = String(seq).padStart(3, '0');
  return `${prefix}/${year}/${branchCode}/${padded}`;
}

function generateRollNumber(branchCode, yearLevel, sectionName, sequence) {
  const shortYear = String(new Date().getFullYear()).slice(-2);
  const sec = sectionName ? sectionName.replace('Section ', '').trim() : 'A';
  const padded = String(sequence).padStart(2, '0');
  return `${shortYear}-${branchCode}-${sec}-${padded}`;
}

export class StudentService {
  // =====================================================================
  // 1. STUDENT DIRECTORY & ADVANCED SEARCH
  // =====================================================================

  static async getStudents(filters = {}) {
    const {
      page = 1,
      limit = 20,
      search = '',
      branch_id,
      year_id,
      section_id,
      status,
      parent_phone,
      sort_by = 'created_at',
      sort_dir = 'desc',
    } = filters;

    if (isConfigured()) {
      const conditions = [];
      const params = [];
      let paramIdx = 1;

      if (search) {
        conditions.push(`(sp.first_name ILIKE $${paramIdx} OR sp.last_name ILIKE $${paramIdx} OR sp.admission_number ILIKE $${paramIdx} OR sp.roll_number ILIKE $${paramIdx})`);
        params.push(`%${search}%`);
        paramIdx++;
      }

      if (branch_id) {
        conditions.push(`se.branch_id = $${paramIdx}`);
        params.push(Number(branch_id));
        paramIdx++;
      }

      if (year_id) {
        conditions.push(`se.year_id = $${paramIdx}`);
        params.push(Number(year_id));
        paramIdx++;
      }

      if (section_id) {
        conditions.push(`se.section_id = $${paramIdx}`);
        params.push(Number(section_id));
        paramIdx++;
      }

      if (status) {
        conditions.push(`sp.status ILIKE $${paramIdx}`);
        params.push(status);
        paramIdx++;
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const countRes = await query(
        `SELECT COUNT(DISTINCT sp.id) as total FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id
         ${whereClause}`,
        params
      );
      const total = parseInt(countRes.rows[0]?.total || 0, 10);

      const offset = (Number(page) - 1) * Number(limit);
      const dataRes = await query(
        `SELECT sp.*, se.branch_id, se.year_id, se.section_id, b.name as branch_name, b.code as branch_code,
                y.name as year_name, s.name as section_name
         FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN years y ON y.id = se.year_id
         LEFT JOIN sections s ON s.id = se.section_id
         ${whereClause}
         ORDER BY sp.${sort_by === 'name' ? 'first_name' : 'created_at'} ${sort_dir.toUpperCase()}
         LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, Number(limit), offset]
      );

      return {
        data: dataRes.rows,
        meta: {
          total,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(total / Number(limit)),
        },
      };
    }

    // In-memory filtering
    let filtered = [...mockStudents];

    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (s) =>
          s.full_name?.toLowerCase().includes(q) ||
          s.first_name?.toLowerCase().includes(q) ||
          s.last_name?.toLowerCase().includes(q) ||
          s.admission_number?.toLowerCase().includes(q) ||
          s.roll_number?.toLowerCase().includes(q) ||
          s.primary_phone?.toLowerCase().includes(q)
      );
    }

    if (branch_id) {
      filtered = filtered.filter((s) => s.branch_id === Number(branch_id));
    }

    if (year_id) {
      filtered = filtered.filter((s) => s.year_id === Number(year_id));
    }

    if (section_id) {
      filtered = filtered.filter((s) => s.section_id === Number(section_id));
    }

    if (status) {
      filtered = filtered.filter((s) => s.status?.toLowerCase() === status.toLowerCase());
    }

    if (parent_phone) {
      const matchingParent = mockGuardians.find(
        (g) => g.father_phone?.includes(parent_phone) || g.mother_phone?.includes(parent_phone)
      );
      if (matchingParent) {
        const linkedStudentIds = mockRelationships
          .filter((r) => r.parent_id === matchingParent.id)
          .map((r) => r.student_id);
        filtered = filtered.filter((s) => linkedStudentIds.includes(s.id));
      } else {
        filtered = [];
      }
    }

    const total = filtered.length;
    const offset = (Number(page) - 1) * Number(limit);
    const paginated = filtered.slice(offset, offset + Number(limit)).map((s) => {
      const branch = mockBranches.find((b) => b.id === s.branch_id);
      const year = mockYears.find((y) => y.id === s.year_id);
      const section = mockSections.find((sec) => sec.id === s.section_id);
      return {
        ...s,
        branch_name: branch?.name || 'MPC',
        branch_code: branch?.code || 'MPC',
        year_name: year?.name || '1st Year',
        section_name: section?.name || 'Section A',
      };
    });

    return {
      data: paginated,
      meta: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    };
  }

  // =====================================================================
  // 2. STUDENT RECORD RETRIEVAL & 14-SECTION PROFILE SUMMARY
  // =====================================================================

  static async getStudentById(studentId) {
    if (isConfigured()) {
      const res = await query(
        `SELECT sp.*, se.branch_id, se.year_id, se.section_id, se.academic_year_id,
                b.name as branch_name, b.code as branch_code, y.name as year_name, s.name as section_name
         FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN years y ON y.id = se.year_id
         LEFT JOIN sections s ON s.id = se.section_id
         WHERE sp.id = $1`,
        [studentId]
      );
      return res.rows[0] || null;
    }

    const s = mockStudents.find((item) => item.id === studentId || item.admission_number === studentId);
    if (!s) return null;

    const branch = mockBranches.find((b) => b.id === s.branch_id);
    const year = mockYears.find((y) => y.id === s.year_id);
    const section = mockSections.find((sec) => sec.id === s.section_id);

    return {
      ...s,
      branch_name: branch?.name || 'MPC',
      branch_code: branch?.code || 'MPC',
      year_name: year?.name || '1st Year',
      section_name: section?.name || 'Section A',
    };
  }

  static async getStudentFullProfile(studentId) {
    const student = await this.getStudentById(studentId);
    if (!student) {
      throw new ApiError(404, 'Student profile not found.');
    }

    const sid = student.id;

    // 1. Basic & Academic
    const basicInfo = {
      id: student.id,
      admission_number: student.admission_number,
      roll_number: student.roll_number,
      full_name: student.full_name || `${student.first_name} ${student.last_name}`,
      first_name: student.first_name,
      last_name: student.last_name,
      gender: student.gender,
      date_of_birth: student.date_of_birth,
      blood_group: student.blood_group,
      nationality: student.nationality || 'Indian',
      category: student.category || 'General',
      primary_phone: student.primary_phone,
      college_email: student.college_email,
      emergency_contact: student.emergency_contact,
      present_address: student.present_address,
      permanent_address: student.permanent_address,
      state: student.state || 'Telangana',
      district: student.district || 'Hyderabad',
      pin_code: student.pin_code || '500001',
      profile_photo_url: student.profile_photo_url,
      custom_fields: student.custom_fields || {},
    };

    const academicInfo = {
      academic_year_id: student.academic_year_id || 1,
      branch_id: student.branch_id,
      branch_name: student.branch_name,
      branch_code: student.branch_code,
      year_id: student.year_id,
      year_name: student.year_name,
      section_id: student.section_id,
      section_name: student.section_name,
      admission_date: student.admission_date,
      admission_category: student.admission_category || 'Convenor / Merit',
      previous_school: student.previous_school,
      tenth_gpa_or_marks: student.tenth_gpa_or_marks,
      status: student.status,
    };

    // 2. Identifiers
    const identifiers = mockIdentifiers.filter((i) => i.student_id === sid);

    // 3. Parents / Guardians
    const rels = mockRelationships.filter((r) => r.student_id === sid);
    const parents = rels.map((r) => {
      const g = mockGuardians.find((item) => item.id === r.parent_id);
      return {
        relationship_id: r.id,
        relationship_type: r.relationship_type,
        is_primary_contact: r.is_primary_contact,
        verification_status: r.verification_status,
        verified_at: r.verified_at,
        guardian: g || null,
      };
    });

    // 4. Documents
    const documents = mockDocuments.filter((d) => d.student_id === sid);

    // 5. Status & Transfer History
    const statusHistory = mockStatusHistory.filter((sh) => sh.student_id === sid);
    const transferHistory = mockTransferHistory.filter((th) => th.student_id === sid);

    // 6. Cross-module summaries (Simulated real-time domain lookups)
    let feeSummary = {
      total_fee: 45000,
      total_paid: 22500,
      balance_due: 22500,
      status: 'PARTIAL',
      next_due_date: '2026-12-15',
    };
    try {
      const account = await FeeService.getStudentFeeAccount(sid);
      if (account) {
        feeSummary = {
          total_fee: Number(account.total_amount_due || 45000),
          total_paid: Number(account.total_paid || 0),
          balance_due: Number(account.total_outstanding || 0),
          status: account.status || 'PENDING',
          fee_account_id: account.id,
        };
      }
    } catch {
      // Keep default summary
    }

    const attendanceSummary = {
      total_working_days: 92,
      days_present: 84,
      days_absent: 8,
      percentage: '91.3%',
      shortage_alert: false,
    };

    const academicMarksSummary = {
      internal_assessment_1: '88.5%',
      quarterly_exam: '86.0%',
      overall_gpa: '9.2 / 10',
      grade: 'A+',
      rank_in_section: 3,
    };

    const examinationSummary = {
      upcoming_exam: 'Half-Yearly Collegiate Exams (Dec 2026)',
      hall_ticket_status: 'ISSUED',
      hall_ticket_number: `HT-2026-${student.admission_number?.slice(-4) || '101'}`,
      seating_room: 'Hall 302, Block A',
    };

    // 7. ID Card & Certificates
    const idCard = mockIdCards.find((c) => c.student_id === sid);
    const certificates = mockCertificates.filter((c) => c.student_id === sid);

    // 8. Account & Access
    const accountLink = mockPortalAccounts.find((a) => a.student_id === sid) || {
      portal_access_status: 'active',
      last_login_at: new Date().toISOString(),
    };

    return {
      student_id: sid,
      overview: {
        ...basicInfo,
        ...academicInfo,
        fee_summary: feeSummary,
        attendance_summary: attendanceSummary,
      },
      personal_information: basicInfo,
      academic_information: academicInfo,
      identification: identifiers,
      parents_guardians: parents,
      documents,
      status_history: statusHistory,
      transfer_history: transferHistory,
      fee_summary: feeSummary,
      attendance_summary: attendanceSummary,
      academic_marks_summary: academicMarksSummary,
      examination_summary: examinationSummary,
      id_card: idCard || null,
      certificates,
      portal_account: accountLink,
    };
  }

  // =====================================================================
  // 3. STUDENT CREATION & PROFILE UPDATE
  // =====================================================================

  static async createStudent(data, actorId = null) {
    const {
      first_name,
      last_name,
      date_of_birth,
      gender = 'Other',
      blood_group,
      primary_phone,
      college_email,
      emergency_contact,
      present_address,
      permanent_address,
      state = 'Telangana',
      district = 'Hyderabad',
      pin_code = '500001',
      branch_id = 1,
      year_id = 1,
      section_id = 1,
      admission_date = new Date().toISOString().split('T')[0],
      admission_category = 'Convenor / Merit',
      previous_school,
      tenth_gpa_or_marks,
      profile_photo_url,
      custom_fields = {},
      custom_admission_number,
    } = data;

    if (!first_name || !last_name) {
      throw new ApiError(400, 'First name and last name are mandatory fields.');
    }
    if (!date_of_birth) {
      throw new ApiError(400, 'Date of birth is mandatory.');
    }
    if (!primary_phone) {
      throw new ApiError(400, 'Primary contact mobile number is mandatory.');
    }

    const admissionNumber = custom_admission_number || generateStudentAdmissionNumber();

    // Check duplicate admission number
    if (isConfigured()) {
      const dup = await query('SELECT id FROM student_profiles WHERE admission_number = $1', [admissionNumber]);
      if (dup.rows.length > 0) {
        throw new ApiError(409, `Admission number ${admissionNumber} already exists.`);
      }
    } else {
      const dup = mockStudents.find((s) => s.admission_number === admissionNumber);
      if (dup) {
        throw new ApiError(409, `Admission number ${admissionNumber} already exists.`);
      }
    }

    const branch = mockBranches.find((b) => b.id === Number(branch_id)) || mockBranches[0];
    const section = mockSections.find((s) => s.id === Number(section_id)) || mockSections[0];
    const rollNumber = generateRollNumber(branch.code, year_id, section.name, mockStudents.length + 1);
    const newStudentId = `stu-uuid-${Date.now()}`;
    const fullName = `${first_name} ${last_name}`.trim();

    const record = {
      id: newStudentId,
      user_id: `usr-stu-${Date.now()}`,
      admission_number: admissionNumber,
      roll_number: rollNumber,
      first_name,
      last_name,
      full_name: fullName,
      gender,
      date_of_birth,
      blood_group: blood_group || 'O+',
      nationality: 'Indian',
      category: 'General',
      primary_phone,
      college_email: college_email || `${first_name.toLowerCase()}.${last_name.toLowerCase()}@student.intercollege.edu`,
      emergency_contact: emergency_contact || primary_phone,
      present_address: present_address || 'Hyderabad',
      permanent_address: permanent_address || present_address || 'Hyderabad',
      state,
      district,
      pin_code,
      previous_school: previous_school || 'State Board High School',
      tenth_gpa_or_marks: tenth_gpa_or_marks || '90%',
      status: 'Active',
      admission_date,
      admission_category,
      profile_photo_url: profile_photo_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
      custom_fields,
      branch_id: Number(branch_id),
      year_id: Number(year_id),
      section_id: Number(section_id),
      academic_year_id: 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (isConfigured()) {
      await withTransaction(async (client) => {
        const userRes = await client.query(
          "INSERT INTO users (full_name, email, role, phone_number) VALUES ($1, $2, 'student', $3) RETURNING id",
          [fullName, record.college_email, primary_phone]
        );
        const createdUserId = userRes.rows[0].id;
        record.user_id = createdUserId;

        const spRes = await client.query(
          `INSERT INTO student_profiles (id, user_id, admission_number, roll_number, first_name, last_name, gender, date_of_birth, blood_group, primary_phone, college_email, present_address, permanent_address, state, district, pin_code, status, admission_date, admission_category, profile_photo_url, custom_fields)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'Active', $17, $18, $19, $20)
           RETURNING *`,
          [
            newStudentId,
            createdUserId,
            admissionNumber,
            rollNumber,
            first_name,
            last_name,
            gender,
            date_of_birth,
            record.blood_group,
            primary_phone,
            record.college_email,
            present_address,
            permanent_address,
            state,
            district,
            pin_code,
            admission_date,
            admission_category,
            record.profile_photo_url,
            JSON.stringify(custom_fields),
          ]
        );

        await client.query(
          `INSERT INTO student_enrollments (student_id, academic_year_id, year_id, branch_id, section_id, status)
           VALUES ($1, 1, $2, $3, $4, 'enrolled')`,
          [newStudentId, Number(year_id), Number(branch_id), Number(section_id)]
        );
      });
    }

    mockStudents.unshift(record);

    // Initial Status Entry
    mockStatusHistory.push({
      id: mockStatusHistory.length + 1,
      student_id: newStudentId,
      previous_status: 'Admitted',
      new_status: 'Active',
      reason: 'Official student enrollment completed.',
      changed_by: actorId || 'admin',
      created_at: new Date().toISOString(),
    });

    // Portal link
    mockPortalAccounts.push({
      id: mockPortalAccounts.length + 1,
      student_id: newStudentId,
      user_id: record.user_id,
      portal_access_status: 'active',
      suspended_reason: null,
      last_login_at: null,
    });

    // Audit log
    this.recordAuditLog({
      actor_id: actorId,
      action: 'STUDENT_CREATED',
      student_id: newStudentId,
      new_value: { admission_number: admissionNumber, full_name: fullName, branch_id, section_id },
      reason: 'Initial enrollment creation',
    });

    return record;
  }

  static async updateStudent(studentId, updateData, actorId = null) {
    const student = await this.getStudentById(studentId);
    if (!student) throw new ApiError(404, 'Student not found.');

    const protectedFields = ['admission_number', 'branch_id', 'academic_year_id'];
    for (const field of protectedFields) {
      if (updateData[field] && updateData[field] !== student[field]) {
        throw new ApiError(403, `Field '${field}' is protected and can only be modified via formal Transfer or Progression workflows.`);
      }
    }

    const previousValue = { ...student };
    const allowedFields = [
      'first_name',
      'last_name',
      'gender',
      'date_of_birth',
      'blood_group',
      'nationality',
      'category',
      'primary_phone',
      'emergency_contact',
      'college_email',
      'present_address',
      'permanent_address',
      'state',
      'district',
      'pin_code',
      'profile_photo_url',
      'custom_fields',
    ];

    allowedFields.forEach((key) => {
      if (updateData[key] !== undefined) {
        student[key] = updateData[key];
      }
    });

    if (updateData.first_name || updateData.last_name) {
      student.full_name = `${student.first_name} ${student.last_name}`.trim();
    }
    student.updated_at = new Date().toISOString();

    this.recordAuditLog({
      actor_id: actorId,
      action: 'STUDENT_PROFILE_UPDATED',
      student_id: student.id,
      previous_value: previousValue,
      new_value: student,
      reason: updateData.reason || 'Administrative profile update',
    });

    return student;
  }

  // =====================================================================
  // 4. STUDENT LIFECYCLE & STATUS MANAGEMENT
  // =====================================================================

  static async updateStudentStatus(studentId, statusData, actorId = null) {
    const { new_status, reason, supporting_document_url } = statusData;
    const student = await this.getStudentById(studentId);
    if (!student) throw new ApiError(404, 'Student not found.');

    const validStatuses = [
      'Applicant',
      'Admitted',
      'Active',
      'On Leave',
      'Temporarily Suspended',
      'Transferred',
      'Withdrawn',
      'Graduated',
      'Archived',
    ];

    if (!validStatuses.includes(new_status)) {
      throw new ApiError(400, `Invalid student status: ${new_status}. Allowed: ${validStatuses.join(', ')}`);
    }

    if (!reason || reason.trim().length < 5) {
      throw new ApiError(400, 'A valid explanation reason (minimum 5 characters) is required for lifecycle transitions.');
    }

    const previousStatus = student.status;
    student.status = new_status;
    student.updated_at = new Date().toISOString();

    const historyRecord = {
      id: mockStatusHistory.length + 1,
      student_id: student.id,
      previous_status: previousStatus,
      new_status,
      reason,
      supporting_document_url: supporting_document_url || null,
      changed_by: actorId || 'admin',
      created_at: new Date().toISOString(),
    };
    mockStatusHistory.push(historyRecord);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'STUDENT_STATUS_CHANGED',
      student_id: student.id,
      previous_value: { status: previousStatus },
      new_value: { status: new_status, reason },
      reason,
    });

    return {
      student_id: student.id,
      previous_status: previousStatus,
      new_status,
      history_record: historyRecord,
    };
  }

  static async getStudentStatusHistory(studentId) {
    return mockStatusHistory.filter((sh) => sh.student_id === studentId);
  }

  // =====================================================================
  // 5. PARENT & GUARDIAN MANAGEMENT & VERIFICATION
  // =====================================================================

  static async getGuardians(filters = {}) {
    const { search = '', page = 1, limit = 20 } = filters;
    let list = [...mockGuardians];

    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (g) =>
          g.father_name?.toLowerCase().includes(q) ||
          g.mother_name?.toLowerCase().includes(q) ||
          g.guardian_name?.toLowerCase().includes(q) ||
          g.father_phone?.includes(q) ||
          g.email?.toLowerCase().includes(q)
      );
    }

    const total = list.length;
    const offset = (Number(page) - 1) * Number(limit);
    const data = list.slice(offset, offset + Number(limit)).map((g) => {
      const linked = mockRelationships
        .filter((r) => r.parent_id === g.id)
        .map((r) => {
          const s = mockStudents.find((stu) => stu.id === r.student_id);
          return {
            student_id: r.student_id,
            relationship_type: r.relationship_type,
            verification_status: r.verification_status,
            student_name: s?.full_name || 'Student',
            admission_number: s?.admission_number,
          };
        });
      return {
        ...g,
        linked_students: linked,
      };
    });

    return {
      data,
      meta: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    };
  }

  static async getGuardianById(guardianId) {
    const g = mockGuardians.find((item) => item.id === guardianId);
    if (!g) throw new ApiError(404, 'Parent / Guardian record not found.');

    const linked = mockRelationships
      .filter((r) => r.parent_id === g.id)
      .map((r) => {
        const s = mockStudents.find((stu) => stu.id === r.student_id);
        return {
          relationship_id: r.id,
          student_id: r.student_id,
          relationship_type: r.relationship_type,
          verification_status: r.verification_status,
          verified_at: r.verified_at,
          student: s || null,
        };
      });

    return {
      ...g,
      linked_children: linked,
    };
  }

  static async createGuardian(guardianData, actorId = null) {
    const { father_name, mother_name, guardian_name, father_phone, mother_phone, email, address, occupation } = guardianData;

    if (!father_name && !mother_name && !guardian_name) {
      throw new ApiError(400, 'At least one parent or legal guardian name is required.');
    }
    const primaryPhone = father_phone || mother_phone || guardianData.guardian_phone;
    if (!primaryPhone) {
      throw new ApiError(400, 'A primary contact mobile phone number is required.');
    }

    const newGuardianId = `grd-uuid-${Date.now()}`;
    const newRecord = {
      id: newGuardianId,
      user_id: `usr-grd-${Date.now()}`,
      father_name: father_name || null,
      father_occupation: occupation || guardianData.father_occupation || null,
      father_phone: father_phone || primaryPhone,
      mother_name: mother_name || null,
      mother_occupation: guardianData.mother_occupation || null,
      mother_phone: mother_phone || null,
      guardian_name: guardian_name || null,
      guardian_phone: guardianData.guardian_phone || null,
      email: email || null,
      address: address || 'Hyderabad',
      preferred_comm_channel: guardianData.preferred_comm_channel || 'SMS',
      annual_income: guardianData.annual_income || 500000,
      created_at: new Date().toISOString(),
    };

    mockGuardians.unshift(newRecord);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'PARENT_RECORD_CREATED',
      new_value: { guardian_id: newGuardianId, phone: primaryPhone },
      reason: 'Created guardian master profile',
    });

    return newRecord;
  }

  static async linkParentToStudent(studentId, linkData, actorId = null) {
    const student = await this.getStudentById(studentId);
    if (!student) throw new ApiError(404, 'Student not found.');

    let parentId = linkData.parent_id;
    if (!parentId) {
      const created = await this.createGuardian(linkData, actorId);
      parentId = created.id;
    }

    const existing = mockRelationships.find((r) => r.parent_id === parentId && r.student_id === student.id);
    if (existing) {
      throw new ApiError(409, 'This parent is already linked to the selected student.');
    }

    const newLink = {
      id: mockRelationships.length + 1,
      parent_id: parentId,
      student_id: student.id,
      relationship_type: linkData.relationship_type || 'Father',
      is_primary_contact: linkData.is_primary_contact ?? true,
      verification_status: linkData.auto_verify ? 'verified' : 'pending',
      verified_at: linkData.auto_verify ? new Date().toISOString() : null,
      verified_by: linkData.auto_verify ? actorId : null,
      verification_notes: linkData.notes || 'Linked through administration dashboard.',
      created_at: new Date().toISOString(),
    };

    mockRelationships.push(newLink);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'PARENT_STUDENT_LINKED',
      student_id: student.id,
      new_value: { parent_id: parentId, relationship: newLink.relationship_type, status: newLink.verification_status },
      reason: 'Parent linked to student',
    });

    return newLink;
  }

  static async verifyParentRelationship(relationshipId, actionData, actorId = null) {
    const { action, method = 'admin_review', notes } = actionData;
    const rel = mockRelationships.find((r) => r.id === Number(relationshipId));
    if (!rel) throw new ApiError(404, 'Relationship link not found.');

    const validActions = ['verified', 'rejected', 'revoked'];
    if (!validActions.includes(action)) {
      throw new ApiError(400, `Invalid action: ${action}. Allowed: ${validActions.join(', ')}`);
    }

    rel.verification_status = action;
    rel.verified_at = new Date().toISOString();
    rel.verified_by = actorId || 'admin';
    rel.verification_notes = notes || `Status marked as ${action}`;

    this.recordAuditLog({
      actor_id: actorId,
      action: `PARENT_RELATIONSHIP_${action.toUpperCase()}`,
      student_id: rel.student_id,
      new_value: { relationship_id: rel.id, status: action, method },
      reason: notes || `Parent relationship transition to ${action}`,
    });

    return rel;
  }

  // =====================================================================
  // 6. STUDENT TRANSFER MANAGEMENT
  // =====================================================================

  static async submitTransferRequest(studentId, transferData, actorId = null) {
    const student = await this.getStudentById(studentId);
    if (!student) throw new ApiError(404, 'Student not found.');

    const {
      transfer_type,
      target_branch_id,
      target_year_id,
      target_section_id,
      target_institution,
      reason,
      supporting_document_url,
    } = transferData;

    if (!transfer_type || !reason) {
      throw new ApiError(400, 'Transfer type and detailed reason are required.');
    }

    const request = {
      id: mockTransferRequests.length + 1,
      student_id: student.id,
      transfer_type,
      current_academic_year_id: 1,
      current_branch_id: student.branch_id,
      current_year_id: student.year_id,
      current_section_id: student.section_id,
      target_branch_id: target_branch_id ? Number(target_branch_id) : student.branch_id,
      target_year_id: target_year_id ? Number(target_year_id) : student.year_id,
      target_section_id: target_section_id ? Number(target_section_id) : student.section_id,
      target_institution: target_institution || null,
      reason,
      supporting_document_url: supporting_document_url || null,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    mockTransferRequests.push(request);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'STUDENT_TRANSFER_REQUESTED',
      student_id: student.id,
      new_value: request,
      reason,
    });

    return request;
  }

  static async getTransferRequests(filters = {}) {
    const { status, studentId } = filters;
    let list = [...mockTransferRequests];

    if (status) list = list.filter((r) => r.status === status);
    if (studentId) list = list.filter((r) => r.student_id === studentId);

    return list.map((r) => {
      const s = mockStudents.find((item) => item.id === r.student_id);
      const fromBranch = mockBranches.find((b) => b.id === r.current_branch_id);
      const toBranch = mockBranches.find((b) => b.id === r.target_branch_id);
      const toSection = mockSections.find((sec) => sec.id === r.target_section_id);
      return {
        ...r,
        student_name: s?.full_name || 'Student',
        admission_number: s?.admission_number,
        from_branch_name: fromBranch?.name,
        to_branch_name: toBranch?.name,
        to_section_name: toSection?.name,
      };
    });
  }

  static async reviewTransferRequest(requestId, reviewData, actorId = null) {
    const { action, review_remarks } = reviewData;
    const req = mockTransferRequests.find((r) => r.id === Number(requestId));
    if (!req) throw new ApiError(404, 'Transfer request not found.');

    if (req.status !== 'pending') {
      throw new ApiError(400, `Transfer request has already been ${req.status}.`);
    }

    if (!['approved', 'rejected'].includes(action)) {
      throw new ApiError(400, 'Action must be either "approved" or "rejected".');
    }

    req.status = action;
    req.reviewed_by = actorId || 'admin';
    req.reviewed_at = new Date().toISOString();
    req.review_remarks = review_remarks || `Transfer request ${action}.`;

    if (action === 'approved') {
      const student = mockStudents.find((s) => s.id === req.student_id);
      if (student) {
        student.branch_id = req.target_branch_id;
        student.year_id = req.target_year_id;
        student.section_id = req.target_section_id;

        // If external transfer, update status to 'Transferred'
        if (req.transfer_type === 'external_transfer') {
          student.status = 'Transferred';
        }

        mockTransferHistory.push({
          id: mockTransferHistory.length + 1,
          transfer_request_id: req.id,
          student_id: student.id,
          transfer_type: req.transfer_type,
          from_branch_id: req.current_branch_id,
          to_branch_id: req.target_branch_id,
          from_section_id: req.current_section_id,
          to_section_id: req.target_section_id,
          effective_date: new Date().toISOString().split('T')[0],
          approved_by: actorId || 'admin',
          created_at: new Date().toISOString(),
        });
      }
    }

    this.recordAuditLog({
      actor_id: actorId,
      action: `STUDENT_TRANSFER_${action.toUpperCase()}`,
      student_id: req.student_id,
      new_value: { request_id: req.id, status: action, remarks: review_remarks },
      reason: review_remarks,
    });

    return req;
  }

  // =====================================================================
  // 7. YEAR PROGRESSION & PROMOTION ENGINE
  // =====================================================================

  static async previewProgression(options = {}) {
    const {
      sourceAcademicYearId = 1,
      targetAcademicYearId = 2,
      sourceYearId = 1,
      targetYearId = 2,
      branchId,
    } = options;

    let eligibleStudents = mockStudents.filter((s) => {
      let match = s.year_id === Number(sourceYearId) && s.status === 'Active';
      if (branchId) match = match && s.branch_id === Number(branchId);
      return match;
    });

    const candidates = eligibleStudents.map((s) => {
      const branch = mockBranches.find((b) => b.id === s.branch_id);
      return {
        student_id: s.id,
        admission_number: s.admission_number,
        student_name: s.full_name,
        current_branch: branch?.name,
        current_year: '1st Year',
        target_year: '2nd Year',
        attendance_rate: '91.3%',
        academic_clearance: true,
        fee_clearance: true,
        recommended_action: 'PROMOTE',
      };
    });

    return {
      source_academic_year_id: sourceAcademicYearId,
      target_academic_year_id: targetAcademicYearId,
      source_year_id: sourceYearId,
      target_year_id: targetYearId,
      total_candidates: candidates.length,
      eligible_count: candidates.filter((c) => c.academic_clearance).length,
      candidates,
    };
  }

  static async executeProgression(progressionPayload, actorId = null) {
    const {
      sourceAcademicYearId = 1,
      targetAcademicYearId = 2,
      sourceYearId = 1,
      targetYearId = 2,
      branchId,
      promotions = [],
    } = progressionPayload;

    if (!promotions || promotions.length === 0) {
      throw new ApiError(400, 'At least one student promotion record is required.');
    }

    const batchCode = `PROG-BATCH-${Date.now()}`;

    // Prevent duplicate promotion in same cycle
    for (const promo of promotions) {
      const alreadyPromoted = mockProgressionRecords.find(
        (pr) => pr.student_id === promo.studentId && pr.target_year_id === Number(targetYearId) && pr.status === 'promoted'
      );
      if (alreadyPromoted) {
        throw new ApiError(409, `Student ${promo.studentId} has already been promoted in this academic cycle.`);
      }
    }

    const batch = {
      id: mockProgressionBatches.length + 1,
      batch_code: batchCode,
      source_academic_year_id: sourceAcademicYearId,
      target_academic_year_id: targetAcademicYearId,
      source_year_id: sourceYearId,
      target_year_id: targetYearId,
      branch_id: branchId ? Number(branchId) : null,
      total_candidates: promotions.length,
      promoted_count: 0,
      detained_count: 0,
      skipped_count: 0,
      status: 'completed',
      executed_by: actorId || 'admin',
      executed_at: new Date().toISOString(),
    };

    const records = [];

    for (const p of promotions) {
      const student = mockStudents.find((s) => s.id === p.studentId);
      if (!student) continue;

      const isPromote = p.status !== 'detained';
      if (isPromote) {
        batch.promoted_count++;
        student.year_id = Number(targetYearId);
        student.section_id = p.targetSectionId || student.section_id;
        student.updated_at = new Date().toISOString();
      } else {
        batch.detained_count++;
      }

      const rec = {
        id: mockProgressionRecords.length + 1,
        batch_id: batch.id,
        student_id: student.id,
        source_year_id: Number(sourceYearId),
        target_year_id: Number(targetYearId),
        source_section_id: student.section_id,
        target_section_id: p.targetSectionId || student.section_id,
        status: isPromote ? 'promoted' : 'detained',
        new_roll_number: p.new_roll_number || null,
        remarks: p.remarks || 'Standard year progression',
        created_at: new Date().toISOString(),
      };
      mockProgressionRecords.push(rec);
      records.push(rec);
    }

    mockProgressionBatches.push(batch);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'YEAR_PROGRESSION_EXECUTED',
      new_value: { batch_code: batchCode, promoted: batch.promoted_count, detained: batch.detained_count },
      reason: `Executed progression batch ${batchCode}`,
    });

    return {
      batch,
      records,
    };
  }

  // =====================================================================
  // 8. STUDENT DOCUMENTS REPOSITORY
  // =====================================================================

  static async uploadDocument(studentId, docData, actorId = null) {
    const student = await this.getStudentById(studentId);
    if (!student) throw new ApiError(404, 'Student not found.');

    const { document_category, document_title, file_name, file_url, mime_type, file_size_bytes, is_restricted, notes } = docData;

    const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowedMimes.includes(mime_type)) {
      throw new ApiError(400, `Unsupported file format: ${mime_type}. Only PDF, JPG, and PNG are allowed.`);
    }

    if (file_size_bytes > 5 * 1024 * 1024) {
      throw new ApiError(400, 'File size exceeds maximum permitted limit of 5MB.');
    }

    const newDoc = {
      id: `doc-uuid-${Date.now()}`,
      student_id: student.id,
      document_category: document_category || 'other',
      document_title: document_title || file_name,
      file_name,
      file_url: file_url || `https://storage.supabase.co/v1/students/docs/${file_name}`,
      mime_type,
      file_size_bytes,
      is_restricted: is_restricted ?? false,
      verification_status: 'pending',
      notes: notes || null,
      uploaded_by: actorId,
      uploaded_at: new Date().toISOString(),
    };

    mockDocuments.unshift(newDoc);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'DOCUMENT_UPLOADED',
      student_id: student.id,
      new_value: { doc_id: newDoc.id, title: newDoc.document_title },
      reason: 'Uploaded student verification document',
    });

    return newDoc;
  }

  static async getStudentDocuments(studentId, requestingRole = 'admin') {
    let docs = mockDocuments.filter((d) => d.student_id === studentId);
    if (requestingRole === 'student' || requestingRole === 'parent') {
      docs = docs.filter((d) => !d.is_restricted);
    }
    return docs;
  }

  static async verifyDocument(documentId, verificationData, actorId = null) {
    const { action, notes } = verificationData;
    const doc = mockDocuments.find((d) => d.id === documentId);
    if (!doc) throw new ApiError(404, 'Document not found.');

    if (!['verified', 'rejected', 'archived'].includes(action)) {
      throw new ApiError(400, 'Action must be "verified", "rejected", or "archived".');
    }

    doc.verification_status = action;
    doc.notes = notes || doc.notes;

    this.recordAuditLog({
      actor_id: actorId,
      action: `DOCUMENT_${action.toUpperCase()}`,
      student_id: doc.student_id,
      new_value: { document_id: doc.id, status: action },
      reason: notes || `Document status updated to ${action}`,
    });

    return doc;
  }

  // =====================================================================
  // 9. PROFILE CORRECTION REQUESTS (SELF-SERVICE)
  // =====================================================================

  static async submitCorrectionRequest(studentId, correctionData, requestedByUser = {}) {
    const student = await this.getStudentById(studentId);
    if (!student) throw new ApiError(404, 'Student not found.');

    const { field_name, requested_value, reason, supporting_document_url } = correctionData;

    const immutableFields = ['admission_number', 'branch_id', 'roll_number', 'academic_year_id', 'marks', 'attendance'];
    if (immutableFields.includes(field_name)) {
      throw new ApiError(403, `Modification of core official field '${field_name}' is prohibited via self-service.`);
    }

    if (!requested_value || !reason) {
      throw new ApiError(400, 'Requested new value and reason for correction are mandatory.');
    }

    const currentVal = student[field_name] || null;

    const req = {
      id: mockCorrectionRequests.length + 1,
      student_id: student.id,
      requested_by_user_id: requestedByUser.id || null,
      requested_by_role: requestedByUser.role || 'student',
      field_name,
      current_value: String(currentVal),
      requested_value: String(requested_value),
      reason,
      supporting_document_url: supporting_document_url || null,
      status: 'pending_review',
      created_at: new Date().toISOString(),
    };

    mockCorrectionRequests.push(req);

    return req;
  }

  static async getCorrectionRequests(filters = {}) {
    const { status, studentId } = filters;
    let list = [...mockCorrectionRequests];
    if (status) list = list.filter((r) => r.status === status);
    if (studentId) list = list.filter((r) => r.student_id === studentId);

    return list.map((r) => {
      const s = mockStudents.find((stu) => stu.id === r.student_id);
      return {
        ...r,
        student_name: s?.full_name || 'Student',
        admission_number: s?.admission_number,
      };
    });
  }

  static async reviewCorrectionRequest(requestId, reviewData, actorId = null) {
    const { action, review_notes } = reviewData;
    const req = mockCorrectionRequests.find((r) => r.id === Number(requestId));
    if (!req) throw new ApiError(404, 'Correction request not found.');

    if (req.status !== 'pending_review') {
      throw new ApiError(400, `Correction request has already been ${req.status}.`);
    }

    if (!['approved', 'rejected'].includes(action)) {
      throw new ApiError(400, 'Action must be "approved" or "rejected".');
    }

    req.status = action;
    req.reviewed_by = actorId || 'admin';
    req.reviewed_at = new Date().toISOString();
    req.review_notes = review_notes || `Request ${action}`;

    if (action === 'approved') {
      const student = mockStudents.find((s) => s.id === req.student_id);
      if (student) {
        student[req.field_name] = req.requested_value;
        student.updated_at = new Date().toISOString();
      }
    }

    this.recordAuditLog({
      actor_id: actorId,
      action: `CORRECTION_REQUEST_${action.toUpperCase()}`,
      student_id: req.student_id,
      new_value: { request_id: req.id, status: action },
      reason: review_notes,
    });

    return req;
  }

  // =====================================================================
  // 10. STUDENT ID CARDS & CERTIFICATE MANAGEMENT
  // =====================================================================

  static async generateIdCard(studentId, cardOptions = {}, actorId = null) {
    const student = await this.getStudentById(studentId);
    if (!student) throw new ApiError(404, 'Student not found.');

    const cardNumber = `IDC-${new Date().getFullYear()}-${student.admission_number?.slice(-4) || '0001'}`;
    const qrToken = `QR-SECURE-${student.id}-${Date.now()}`;

    const newCard = {
      id: mockIdCards.length + 1,
      student_id: student.id,
      card_number: cardNumber,
      academic_year_id: 1,
      issue_date: new Date().toISOString().split('T')[0],
      valid_until: cardOptions.valid_until || '2028-05-31',
      qr_code_token: qrToken,
      status: 'active',
      reprint_count: 0,
      created_at: new Date().toISOString(),
    };

    mockIdCards.push(newCard);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'ID_CARD_GENERATED',
      student_id: student.id,
      new_value: { card_number: cardNumber, qr_token: qrToken },
      reason: 'Generated official student identity card',
    });

    return newCard;
  }

  static async updateIdCardStatus(cardId, updateData, actorId = null) {
    const { status, reason } = updateData;
    const card = mockIdCards.find((c) => c.id === Number(cardId));
    if (!card) throw new ApiError(404, 'ID card not found.');

    card.status = status;
    card.updated_at = new Date().toISOString();

    this.recordAuditLog({
      actor_id: actorId,
      action: `ID_CARD_${status.toUpperCase()}`,
      student_id: card.student_id,
      new_value: { card_id: card.id, status, reason },
      reason,
    });

    return card;
  }

  static async verifyIdCardQr(qrCodeToken) {
    const card = mockIdCards.find((c) => c.qr_code_token === qrCodeToken);
    if (!card) throw new ApiError(404, 'Invalid or unrecognized ID Card verification QR code.');

    const student = mockStudents.find((s) => s.id === card.student_id);
    const branch = mockBranches.find((b) => b.id === student?.branch_id);

    return {
      is_valid: card.status === 'active',
      card_status: card.status,
      card_number: card.card_number,
      student_name: student?.full_name,
      admission_number: student?.admission_number,
      branch: branch?.name,
      valid_until: card.valid_until,
      institution: 'Government Junior College',
    };
  }

  static async issueCertificate(studentId, certData, actorId = null) {
    const student = await this.getStudentById(studentId);
    if (!student) throw new ApiError(404, 'Student not found.');

    const { certificate_type, signatory_name, signatory_designation, notes } = certData;

    const certNumber = `CERT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const verificationToken = `V-CERT-${Date.now()}`;

    const cert = {
      id: mockCertificates.length + 1,
      certificate_number: certNumber,
      student_id: student.id,
      certificate_type: certificate_type || 'BONAFIDE',
      academic_year_id: 1,
      issue_date: new Date().toISOString().split('T')[0],
      signatory_name: signatory_name || 'Dr. K. S. Ramanujam',
      signatory_designation: signatory_designation || 'Principal',
      verification_token: verificationToken,
      status: 'approved',
      issued_by: actorId || 'admin',
      notes: notes || null,
      created_at: new Date().toISOString(),
    };

    mockCertificates.push(cert);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'CERTIFICATE_ISSUED',
      student_id: student.id,
      new_value: { cert_number: certNumber, type: cert.certificate_type },
      reason: 'Official administrative certificate issuance',
    });

    return cert;
  }

  // =====================================================================
  // 11. PORTAL ACCOUNT ACCESS MANAGEMENT
  // =====================================================================

  static async updatePortalAccess(studentId, accessData, actorId = null) {
    const { portal_access_status, reason } = accessData;
    const student = await this.getStudentById(studentId);
    if (!student) throw new ApiError(404, 'Student not found.');

    let acc = mockPortalAccounts.find((a) => a.student_id === student.id);
    if (!acc) {
      acc = {
        id: mockPortalAccounts.length + 1,
        student_id: student.id,
        user_id: student.user_id,
        portal_access_status: 'active',
        suspended_reason: null,
      };
      mockPortalAccounts.push(acc);
    }

    acc.portal_access_status = portal_access_status;
    acc.suspended_reason = portal_access_status === 'suspended' ? reason : null;
    acc.updated_at = new Date().toISOString();

    this.recordAuditLog({
      actor_id: actorId,
      action: `PORTAL_ACCESS_${portal_access_status.toUpperCase()}`,
      student_id: student.id,
      new_value: { status: portal_access_status, reason },
      reason,
    });

    return acc;
  }

  // =====================================================================
  // 12. BULK STUDENT IMPORT & BULK UPDATE
  // =====================================================================

  static async previewBulkImport(rows = []) {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new ApiError(400, 'Import file is empty. Please provide student data rows.');
    }

    const previewResults = [];
    const errors = [];
    let validCount = 0;
    let duplicateCount = 0;

    const seenAdmissions = new Set();

    rows.forEach((row, idx) => {
      const rowNum = idx + 1;
      const rowErrors = [];

      if (!row.first_name || !row.last_name) {
        rowErrors.push('First name and last name are required.');
      }
      if (!row.date_of_birth) {
        rowErrors.push('Date of birth is required.');
      }
      if (!row.primary_phone) {
        rowErrors.push('Primary phone number is required.');
      }

      const admissionNo = row.admission_number || `TEMP-ADM-${rowNum}`;
      if (seenAdmissions.has(admissionNo)) {
        rowErrors.push(`Duplicate admission number ${admissionNo} within uploaded file.`);
        duplicateCount++;
      } else {
        seenAdmissions.add(admissionNo);
      }

      const existingInDb = mockStudents.find((s) => s.admission_number === admissionNo);
      if (existingInDb) {
        rowErrors.push(`Admission number ${admissionNo} already exists in college records.`);
        duplicateCount++;
      }

      if (rowErrors.length > 0) {
        errors.push({
          row: rowNum,
          admission_number: admissionNo,
          name: `${row.first_name || ''} ${row.last_name || ''}`.trim(),
          errors: rowErrors,
        });
      } else {
        validCount++;
        previewResults.push({
          row: rowNum,
          admission_number: admissionNo,
          first_name: row.first_name,
          last_name: row.last_name,
          gender: row.gender || 'Other',
          date_of_birth: row.date_of_birth,
          primary_phone: row.primary_phone,
          branch_code: row.branch_code || 'MPC',
          year_level: row.year_level || 1,
          status: 'VALID',
        });
      }
    });

    return {
      total_rows: rows.length,
      valid_rows: validCount,
      invalid_rows: errors.length,
      duplicate_rows: duplicateCount,
      preview: previewResults.slice(0, 50),
      errors,
    };
  }

  static async executeBulkImport(importPayload, actorId = null) {
    const { rows = [], allowPartialSuccess = true } = importPayload;
    const preview = await this.previewBulkImport(rows);

    if (!allowPartialSuccess && preview.invalid_rows > 0) {
      throw new ApiError(400, `Import aborted: ${preview.invalid_rows} rows contain errors and strict import is enabled.`);
    }

    const imported = [];
    const failedRows = [];

    const validRowIndices = new Set(preview.preview.map((p) => p.row));

    rows.forEach((row, idx) => {
      const rowNum = idx + 1;
      if (validRowIndices.has(rowNum)) {
        try {
          const student = {
            id: `stu-bulk-${Date.now()}-${rowNum}`,
            user_id: `usr-bulk-${Date.now()}-${rowNum}`,
            admission_number: row.admission_number || generateStudentAdmissionNumber(),
            roll_number: generateRollNumber(row.branch_code || 'MPC', row.year_level || 1, 'A', mockStudents.length + 1),
            first_name: row.first_name,
            last_name: row.last_name,
            full_name: `${row.first_name} ${row.last_name}`.trim(),
            gender: row.gender || 'Other',
            date_of_birth: row.date_of_birth,
            blood_group: row.blood_group || 'O+',
            nationality: 'Indian',
            category: row.category || 'General',
            primary_phone: row.primary_phone,
            college_email: `${row.first_name.toLowerCase()}.${row.last_name.toLowerCase()}@student.intercollege.edu`,
            emergency_contact: row.emergency_contact || row.primary_phone,
            present_address: row.present_address || 'Hyderabad',
            permanent_address: row.permanent_address || 'Hyderabad',
            state: 'Telangana',
            district: 'Hyderabad',
            pin_code: '500001',
            status: 'Active',
            admission_date: new Date().toISOString().split('T')[0],
            branch_id: row.branch_id ? Number(row.branch_id) : 1,
            year_id: row.year_level ? Number(row.year_level) : 1,
            section_id: row.section_id ? Number(row.section_id) : 1,
            created_at: new Date().toISOString(),
          };
          mockStudents.push(student);
          imported.push(student);
        } catch (err) {
          failedRows.push({ row: rowNum, error: err.message });
        }
      }
    });

    this.recordAuditLog({
      actor_id: actorId,
      action: 'BULK_STUDENT_IMPORTED',
      new_value: { total: rows.length, imported_count: imported.length, failed_count: failedRows.length },
      reason: `Executed bulk student import (${imported.length} records)`,
    });

    return {
      total_rows: rows.length,
      imported_count: imported.length,
      failed_count: failedRows.length,
      imported_records: imported,
      failed_rows: failedRows,
    };
  }

  static async executeBulkUpdate(updatePayload, actorId = null) {
    const { updateType, studentIds = [], payload = {} } = updatePayload;

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      throw new ApiError(400, 'Student IDs list cannot be empty.');
    }

    let affectedCount = 0;
    const modified = [];

    studentIds.forEach((sid) => {
      const student = mockStudents.find((s) => s.id === sid);
      if (student) {
        if (updateType === 'section_assignment' && payload.section_id) {
          student.section_id = Number(payload.section_id);
          affectedCount++;
          modified.push(student);
        } else if (updateType === 'status_change' && payload.status) {
          student.status = payload.status;
          affectedCount++;
          modified.push(student);
        }
      }
    });

    this.recordAuditLog({
      actor_id: actorId,
      action: 'BULK_STUDENT_UPDATED',
      new_value: { updateType, affectedCount, payload },
      reason: `Bulk update applied to ${affectedCount} students`,
    });

    return {
      update_type: updateType,
      affected_count: affectedCount,
      modified_students: modified,
    };
  }

  // =====================================================================
  // 13. AUDIT LOGGING & ANALYTICS REPORTS
  // =====================================================================

  static recordAuditLog(logEntry) {
    const entry = {
      id: mockAuditLogs.length + 1,
      actor_id: logEntry.actor_id || 'system',
      actor_role: logEntry.actor_role || 'admin',
      action: logEntry.action,
      student_id: logEntry.student_id || null,
      previous_value: logEntry.previous_value || null,
      new_value: logEntry.new_value || null,
      reason: logEntry.reason || null,
      created_at: new Date().toISOString(),
    };
    mockAuditLogs.unshift(entry);
    return entry;
  }

  static async getAuditLogs(filters = {}) {
    const { studentId, limit = 50 } = filters;
    let list = [...mockAuditLogs];
    if (studentId) list = list.filter((l) => l.student_id === studentId);
    return list.slice(0, Number(limit));
  }

  static async getStudentReports() {
    const total = mockStudents.length;
    const active = mockStudents.filter((s) => s.status === 'Active').length;
    const onLeave = mockStudents.filter((s) => s.status === 'On Leave').length;
    const suspended = mockStudents.filter((s) => s.status === 'Temporarily Suspended').length;
    const transferred = mockStudents.filter((s) => s.status === 'Transferred').length;
    const graduated = mockStudents.filter((s) => s.status === 'Graduated').length;

    const branchWise = mockBranches.map((b) => ({
      branch_id: b.id,
      branch_code: b.code,
      branch_name: b.name,
      student_count: mockStudents.filter((s) => s.branch_id === b.id).length,
    }));

    const yearWise = mockYears.map((y) => ({
      year_id: y.id,
      year_name: y.name,
      student_count: mockStudents.filter((s) => s.year_id === y.id).length,
    }));

    const verifiedParents = mockRelationships.filter((r) => r.verification_status === 'verified').length;
    const pendingDocuments = mockDocuments.filter((d) => d.verification_status === 'pending').length;

    return {
      summary: {
        total_students: total,
        active_students: active,
        on_leave: onLeave,
        suspended,
        transferred,
        graduated,
        parent_verified_rate: total > 0 ? `${Math.round((verifiedParents / total) * 100)}%` : '0%',
        pending_document_reviews: pendingDocuments,
      },
      branch_distribution: branchWise,
      year_distribution: yearWise,
    };
  }
}
