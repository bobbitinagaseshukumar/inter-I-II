/**
 * College Online Admission, Application & Enrollment Engine
 * Module 06: Campaigns, Multi-Step Applications, Verification, Eligibility,
 *            Interviews, Merit Lists, Offers & Idempotent Student Enrollment
 */

import crypto from 'crypto';
import { query, isConfigured, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { FeeService } from './fee.service.js';
import { HomepageSourceEventListener } from './homepageUpdates.service.js';

// =====================================================================
// UNIQUE NUMBER GENERATORS
// =====================================================================

export function generateApplicationNumber() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `APP-${dateStr}-${randomHex}`;
}

export function generateOfferNumber() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `OFFER-${dateStr}-${randomHex}`;
}

export function generateAdmissionNumber() {
  const year = new Date().getFullYear();
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ADM-${year}-${randomHex}`;
}

// =====================================================================
// IN-MEMORY FALLBACK REPOSITORY (Standalone Testing & Development)
// =====================================================================

let mockCampaigns = [
  {
    id: 1,
    title: 'Intermediate 1st Year General Admissions 2026–2027',
    code: 'ADM-CAMP-2026-GEN',
    academic_year_id: 1,
    academic_year_name: '2026–2027',
    description: 'Mainstream collegiate intake for MPC, BiPC, and MA streams.',
    start_date: '2026-05-01',
    end_date: '2026-07-31',
    extended_deadline: null,
    status: 'open',
    is_published: true,
    application_fee: 500.00,
    admission_fee: 5000.00,
    selection_method: 'merit',
    requires_test: false,
    requires_interview: false,
    instructions: 'Complete all steps accurately. Upload original matriculation memo and transfer certificate.',
    contact_email: 'admissions@intercollege.edu',
    contact_phone: '+91 40 2891 0022',
  },
  {
    id: 2,
    title: 'Intermediate Sports & Cultural Quota Admissions 2026–2027',
    code: 'ADM-CAMP-2026-SPT',
    academic_year_id: 1,
    academic_year_name: '2026–2027',
    description: 'Special quota admissions for state and national athletic medalists.',
    start_date: '2026-05-15',
    end_date: '2026-07-15',
    extended_deadline: null,
    status: 'open',
    is_published: true,
    application_fee: 250.00,
    admission_fee: 5000.00,
    selection_method: 'interview',
    requires_test: false,
    requires_interview: true,
    instructions: 'Attach official sports tournament achievement certificates and medical certificate.',
    contact_email: 'sports.admissions@intercollege.edu',
    contact_phone: '+91 40 2891 0023',
  },
];

let mockSeatAllocations = [
  { id: 1, campaign_id: 1, branch_id: 1, branch_code: 'MPC', branch_name: 'Mathematics, Physics, Chemistry', year_id: 1, total_seats: 120, filled_seats: 45, min_eligibility_percentage: 60.00 },
  { id: 2, campaign_id: 1, branch_id: 2, branch_code: 'BiPC', branch_name: 'Biology, Physics, Chemistry', year_id: 1, total_seats: 100, filled_seats: 38, min_eligibility_percentage: 60.00 },
  { id: 3, campaign_id: 1, branch_id: 3, branch_code: 'MA', branch_name: 'Mathematics & Arts', year_id: 1, total_seats: 60, filled_seats: 22, min_eligibility_percentage: 50.00 },
];

let mockApplications = [
  {
    id: 'app-001',
    application_number: 'APP-20260515-88A1',
    campaign_id: 1,
    academic_year_id: 1,
    target_year_id: 1,
    target_branch_id: 1,
    first_preference_branch_id: 1,
    second_preference_branch_id: 2,
    third_preference_branch_id: 3,
    applicant_name: 'Siddharth Rao',
    applicant_email: 'siddharth.rao@example.com',
    applicant_phone: '9848011223',
    date_of_birth: '2010-04-12',
    gender: 'Male',
    nationality: 'Indian',
    state: 'Telangana',
    district: 'Hyderabad',
    pincode: '500034',
    current_address: 'Flat 402, Green Meadows, Banjara Hills, Hyderabad',
    permanent_address: 'Flat 402, Green Meadows, Banjara Hills, Hyderabad',
    father_name: 'Ramesh Rao',
    father_phone: '9848099887',
    mother_name: 'Sunitha Rao',
    parent_email: 'ramesh.rao@example.com',
    parent_occupation: 'Civil Engineer',
    tenth_school_name: 'St. Paul High School',
    tenth_board: 'SSC State Board',
    tenth_hall_ticket_no: 'SSC-2026-992144',
    tenth_gpa_or_marks: '9.4 GPA',
    previous_passing_year: 2026,
    previous_percentage: 94.00,
    hostel_required: false,
    transport_required: true,
    application_fee_paid: true,
    application_fee_amount: 500.00,
    status: 'under_review',
    eligibility_status: 'eligible',
    eligibility_notes: '10th SSC percentage 94% meets MPC criteria (min 60%).',
    merit_score: 94.00,
    merit_rank: 4,
    created_at: '2026-05-15T10:30:00.000Z',
  },
  {
    id: 'app-002',
    application_number: 'APP-20260518-99B2',
    campaign_id: 1,
    academic_year_id: 1,
    target_year_id: 1,
    target_branch_id: 2,
    first_preference_branch_id: 2,
    second_preference_branch_id: 1,
    applicant_name: 'Ananya Reddy',
    applicant_email: 'ananya.reddy@example.com',
    applicant_phone: '9848055443',
    date_of_birth: '2010-08-25',
    gender: 'Female',
    nationality: 'Indian',
    state: 'Telangana',
    district: 'Secunderabad',
    pincode: '500003',
    current_address: 'House 12-4, Marredpally, Secunderabad',
    permanent_address: 'House 12-4, Marredpally, Secunderabad',
    father_name: 'Srinivas Reddy',
    father_phone: '9848077665',
    mother_name: 'Radhika Reddy',
    parent_email: 'srinivas.reddy@example.com',
    parent_occupation: 'Physician',
    tenth_school_name: 'Kendriya Vidyalaya',
    tenth_board: 'CBSE',
    tenth_hall_ticket_no: 'CBSE-2026-118832',
    tenth_gpa_or_marks: '9.8 GPA',
    previous_passing_year: 2026,
    previous_percentage: 98.00,
    hostel_required: false,
    transport_required: false,
    application_fee_paid: true,
    application_fee_amount: 500.00,
    status: 'offer_accepted',
    eligibility_status: 'eligible',
    eligibility_notes: 'CBSE percentage 98% qualifies for BiPC standard intake.',
    merit_score: 98.00,
    merit_rank: 1,
    created_at: '2026-05-18T14:15:00.000Z',
  },
];

let mockDocuments = [
  {
    id: 'doc-001',
    application_id: 'app-001',
    document_type: 'student_photo',
    original_filename: 'siddharth_photo.jpg',
    storage_path: 'admissions/app-001/student_photo.jpg',
    file_size_kb: 245,
    mime_type: 'image/jpeg',
    verification_status: 'verified',
    rejection_reason: null,
    created_at: '2026-05-15T10:45:00.000Z',
  },
  {
    id: 'doc-002',
    application_id: 'app-001',
    document_type: 'tenth_marks_memo',
    original_filename: 'ssc_marks_memo_2026.pdf',
    storage_path: 'admissions/app-001/tenth_marks_memo.pdf',
    file_size_kb: 1040,
    mime_type: 'application/pdf',
    verification_status: 'verified',
    rejection_reason: null,
    created_at: '2026-05-15T10:50:00.000Z',
  },
  {
    id: 'doc-003',
    application_id: 'app-002',
    document_type: 'tenth_marks_memo',
    original_filename: 'cbse_marks_memo.pdf',
    storage_path: 'admissions/app-002/tenth_marks_memo.pdf',
    file_size_kb: 890,
    mime_type: 'application/pdf',
    verification_status: 'verified',
    rejection_reason: null,
    created_at: '2026-05-18T14:30:00.000Z',
  },
];

let mockInterviews = [];

let mockOffers = [
  {
    id: 'off-001',
    application_id: 'app-002',
    offer_number: 'OFFER-20260601-992A',
    branch_id: 2,
    branch_name: 'BiPC (Biology, Physics, Chemistry)',
    academic_year_id: 1,
    issue_date: '2026-06-01',
    expiry_date: '2026-06-20',
    admission_fee_amount: 5000.00,
    status: 'accepted',
    conditions: 'Offer contingent on submission of original Transfer Certificate before matriculation.',
    response_date: '2026-06-05T11:00:00.000Z',
  },
];

let mockEnrollments = [];

let mockStatusHistory = [
  {
    id: 'sh-001',
    application_id: 'app-001',
    previous_status: 'draft',
    new_status: 'submitted',
    reason: 'Applicant submitted complete form and verified documents.',
    created_at: '2026-05-15T11:00:00.000Z',
  },
];

// =====================================================================
// SERVICE CLASS: AdmissionService
// =====================================================================
export class AdmissionService {

  // -------------------------------------------------------------------
  // 1. ADMISSION CAMPAIGN MANAGEMENT
  // -------------------------------------------------------------------
  static async getAdmissionCampaigns(filters = {}) {
    if (isConfigured()) {
      let sql = 'SELECT * FROM admission_campaigns WHERE 1=1';
      const params = [];
      if (filters.is_published !== undefined) {
        params.push(filters.is_published);
        sql += ` AND is_published = $${params.length}`;
      }
      if (filters.status) {
        params.push(filters.status);
        sql += ` AND status = $${params.length}`;
      }
      sql += ' ORDER BY id DESC';
      const res = await query(sql, params);
      return res.rows;
    }

    let list = [...mockCampaigns];
    if (filters.is_published !== undefined) {
      list = list.filter((c) => c.is_published === Boolean(filters.is_published));
    }
    if (filters.status) {
      list = list.filter((c) => c.status === filters.status);
    }
    return list;
  }

  static async getAdmissionCampaignById(id) {
    if (isConfigured()) {
      const res = await query('SELECT * FROM admission_campaigns WHERE id = $1', [id]);
      if (res.rows.length === 0) throw new ApiError(404, 'Admission campaign not found.');
      const campaign = res.rows[0];

      const seatsRes = await query(
        `SELECT asa.*, b.name as branch_name, b.code as branch_code
         FROM admission_seat_allocations asa
         JOIN branches b ON asa.branch_id = b.id
         WHERE asa.campaign_id = $1`,
        [id]
      );
      campaign.seat_allocations = seatsRes.rows;
      return campaign;
    }

    const campaign = mockCampaigns.find((c) => c.id === Number(id));
    if (!campaign) throw new ApiError(404, 'Admission campaign not found.');
    campaign.seat_allocations = mockSeatAllocations.filter((s) => s.campaign_id === Number(id));
    return campaign;
  }

  static async createAdmissionCampaign(data, userId = null) {
    if (!data.title || !data.start_date || !data.end_date) {
      throw new ApiError(400, 'Campaign title, start date, and end date are required.');
    }
    const code = data.code || `ADM-CAMP-${Date.now()}`;

    if (isConfigured()) {
      const ins = await query(
        `INSERT INTO admission_campaigns (title, code, academic_year_id, description, start_date, end_date, status, is_published, application_fee, admission_fee, selection_method, requires_test, requires_interview, instructions, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING *`,
        [
          data.title.trim(),
          code,
          data.academic_year_id || 1,
          data.description || '',
          data.start_date,
          data.end_date,
          data.status || 'draft',
          data.is_published ?? false,
          data.application_fee || 500.00,
          data.admission_fee || 5000.00,
          data.selection_method || 'merit',
          data.requires_test ?? false,
          data.requires_interview ?? false,
          data.instructions || '',
          userId,
        ]
      );
      return ins.rows[0];
    }

    const newCamp = {
      id: mockCampaigns.length + 1,
      title: data.title.trim(),
      code,
      academic_year_id: data.academic_year_id || 1,
      academic_year_name: '2026–2027',
      description: data.description || '',
      start_date: data.start_date,
      end_date: data.end_date,
      status: data.status || 'draft',
      is_published: data.is_published ?? false,
      application_fee: data.application_fee || 500.00,
      admission_fee: data.admission_fee || 5000.00,
      selection_method: data.selection_method || 'merit',
      requires_test: data.requires_test ?? false,
      requires_interview: data.requires_interview ?? false,
      instructions: data.instructions || '',
      contact_email: 'admissions@intercollege.edu',
      contact_phone: '+91 40 2891 0022',
    };
    mockCampaigns.push(newCamp);
    return newCamp;
  }

  static async publishAdmissionCampaign(id, userId = null) {
    if (isConfigured()) {
      const res = await query(
        'UPDATE admission_campaigns SET is_published = TRUE, status = \'open\', updated_at = NOW() WHERE id = $1 RETURNING *',
        [id]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Campaign not found.');
      await HomepageSourceEventListener.onAdmissionCampaignPublished(res.rows[0], { id: userId }).catch(() => {});
      return res.rows[0];
    }

    const camp = mockCampaigns.find((c) => c.id === Number(id));
    if (!camp) throw new ApiError(404, 'Campaign not found.');
    camp.is_published = true;
    camp.status = 'open';
    return camp;
  }

  // -------------------------------------------------------------------
  // 2. APPLICATION INTAKE & DRAFT MANAGEMENT
  // -------------------------------------------------------------------
  static async createApplicationDraft(data, userId = null) {
    if (!data.applicant_name || !data.applicant_email || !data.applicant_phone) {
      throw new ApiError(400, 'Applicant full name, email address, and mobile phone number are required.');
    }

    // Check duplicate application under same campaign
    const campaignId = Number(data.campaign_id || 1);
    if (isConfigured()) {
      const dup = await query(
        'SELECT id FROM admission_applications WHERE campaign_id = $1 AND (applicant_email = $2 OR applicant_phone = $3)',
        [campaignId, data.applicant_email.trim().toLowerCase(), data.applicant_phone.trim()]
      );
      if (dup.rows.length > 0) {
        throw new ApiError(409, 'An application with this email or mobile number already exists for this admission campaign.');
      }
    } else {
      const dup = mockApplications.find(
        (a) => a.campaign_id === campaignId && (a.applicant_email === data.applicant_email || a.applicant_phone === data.applicant_phone)
      );
      if (dup) {
        throw new ApiError(409, 'An application with this email or mobile number already exists for this admission campaign.');
      }
    }

    const applicationNumber = generateApplicationNumber();

    const applicationRecord = {
      id: `app-${Date.now()}`,
      application_number: applicationNumber,
      campaign_id: campaignId,
      academic_year_id: 1,
      target_year_id: 1,
      target_branch_id: data.target_branch_id || data.first_preference_branch_id || 1,
      first_preference_branch_id: data.first_preference_branch_id || 1,
      second_preference_branch_id: data.second_preference_branch_id || null,
      third_preference_branch_id: data.third_preference_branch_id || null,
      applicant_name: data.applicant_name.trim(),
      applicant_email: data.applicant_email.trim().toLowerCase(),
      applicant_phone: data.applicant_phone.trim(),
      date_of_birth: data.date_of_birth || '2010-01-01',
      gender: data.gender || 'Not Specified',
      nationality: data.nationality || 'Indian',
      state: data.state || 'Telangana',
      district: data.district || '',
      pincode: data.pincode || '',
      current_address: data.current_address || '',
      permanent_address: data.permanent_address || '',
      father_name: data.father_name || '',
      father_phone: data.father_phone || '',
      mother_name: data.mother_name || '',
      parent_email: data.parent_email || '',
      parent_occupation: data.parent_occupation || '',
      tenth_school_name: data.tenth_school_name || '',
      tenth_board: data.tenth_board || '',
      tenth_hall_ticket_no: data.tenth_hall_ticket_no || '',
      tenth_gpa_or_marks: data.tenth_gpa_or_marks || '',
      previous_passing_year: data.previous_passing_year || 2026,
      previous_percentage: Number(data.previous_percentage || 0),
      hostel_required: Boolean(data.hostel_required),
      transport_required: Boolean(data.transport_required),
      application_fee_paid: false,
      application_fee_amount: 500.00,
      status: 'draft',
      eligibility_status: 'pending',
      created_at: new Date().toISOString(),
    };

    if (isConfigured()) {
      const ins = await query(
        `INSERT INTO admission_applications (application_number, campaign_id, academic_year_id, target_year_id, target_branch_id, first_preference_branch_id, second_preference_branch_id, third_preference_branch_id, applicant_name, applicant_email, applicant_phone, date_of_birth, gender, nationality, state, district, pincode, current_address, permanent_address, father_name, father_phone, mother_name, parent_email, parent_occupation, tenth_school_name, tenth_board, tenth_hall_ticket_no, tenth_gpa_or_marks, previous_passing_year, previous_percentage, hostel_required, transport_required, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, 'draft') RETURNING *`,
        [
          applicationNumber,
          applicationRecord.campaign_id,
          applicationRecord.academic_year_id,
          applicationRecord.target_year_id,
          applicationRecord.target_branch_id,
          applicationRecord.first_preference_branch_id,
          applicationRecord.second_preference_branch_id,
          applicationRecord.third_preference_branch_id,
          applicationRecord.applicant_name,
          applicationRecord.applicant_email,
          applicationRecord.applicant_phone,
          applicationRecord.date_of_birth,
          applicationRecord.gender,
          applicationRecord.nationality,
          applicationRecord.state,
          applicationRecord.district,
          applicationRecord.pincode,
          applicationRecord.current_address,
          applicationRecord.permanent_address,
          applicationRecord.father_name,
          applicationRecord.father_phone,
          applicationRecord.mother_name,
          applicationRecord.parent_email,
          applicationRecord.parent_occupation,
          applicationRecord.tenth_school_name,
          applicationRecord.tenth_board,
          applicationRecord.tenth_hall_ticket_no,
          applicationRecord.tenth_gpa_or_marks,
          applicationRecord.previous_passing_year,
          applicationRecord.previous_percentage,
          applicationRecord.hostel_required,
          applicationRecord.transport_required,
        ]
      );
      return ins.rows[0];
    }

    mockApplications.push(applicationRecord);
    return applicationRecord;
  }

  static async updateApplicationDraft(id, data) {
    if (isConfigured()) {
      const res = await query(
        `UPDATE admission_applications
         SET applicant_name = COALESCE($1, applicant_name),
             date_of_birth = COALESCE($2, date_of_birth),
             father_name = COALESCE($3, father_name),
             father_phone = COALESCE($4, father_phone),
             mother_name = COALESCE($5, mother_name),
             current_address = COALESCE($6, current_address),
             permanent_address = COALESCE($7, permanent_address),
             tenth_school_name = COALESCE($8, tenth_school_name),
             tenth_board = COALESCE($9, tenth_board),
             previous_percentage = COALESCE($10, previous_percentage),
             target_branch_id = COALESCE($11, target_branch_id),
             first_preference_branch_id = COALESCE($12, first_preference_branch_id),
             hostel_required = COALESCE($13, hostel_required),
             transport_required = COALESCE($14, transport_required),
             updated_at = NOW()
         WHERE id = $15 AND status = 'draft' RETURNING *`,
        [
          data.applicant_name,
          data.date_of_birth,
          data.father_name,
          data.father_phone,
          data.mother_name,
          data.current_address,
          data.permanent_address,
          data.tenth_school_name,
          data.tenth_board,
          data.previous_percentage ? Number(data.previous_percentage) : null,
          data.target_branch_id,
          data.first_preference_branch_id,
          data.hostel_required,
          data.transport_required,
          id,
        ]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Draft application not found or cannot be modified.');
      return res.rows[0];
    }

    const app = mockApplications.find((a) => a.id === id || a.application_number === id);
    if (!app) throw new ApiError(404, 'Draft application not found.');
    if (app.status !== 'draft') throw new ApiError(400, 'Only draft applications can be edited.');

    Object.assign(app, {
      ...data,
      previous_percentage: data.previous_percentage !== undefined ? Number(data.previous_percentage) : app.previous_percentage,
    });
    return app;
  }

  static async getApplicationById(id) {
    if (isConfigured()) {
      const res = await query(
        `SELECT aa.*, ac.title as campaign_title, b.name as target_branch_name, b.code as target_branch_code
         FROM admission_applications aa
         LEFT JOIN admission_campaigns ac ON aa.campaign_id = ac.id
         LEFT JOIN branches b ON aa.target_branch_id = b.id
         WHERE aa.id = $1 OR aa.application_number = $1`,
        [id]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Application not found.');
      const application = res.rows[0];

      const docsRes = await query('SELECT * FROM admission_document_uploads WHERE application_id = $1', [application.id]);
      application.documents = docsRes.rows;
      return application;
    }

    const app = mockApplications.find((a) => a.id === id || a.application_number === id);
    if (!app) throw new ApiError(404, 'Application not found.');
    const docs = mockDocuments.filter((d) => d.application_id === app.id);
    return { ...app, documents: docs };
  }

  static async getApplicationByNumber(applicationNumber, emailOrPhone = null) {
    const app = await this.getApplicationById(applicationNumber);
    if (emailOrPhone) {
      const cleanVerify = emailOrPhone.trim().toLowerCase();
      if (app.applicant_email !== cleanVerify && app.applicant_phone !== cleanVerify) {
        throw new ApiError(403, 'Provided verification email or mobile number does not match application records.');
      }
    }
    return app;
  }

  static async getApplications(filters = {}) {
    if (isConfigured()) {
      let sql = `
        SELECT aa.*, ac.title as campaign_title, b.name as target_branch_name, b.code as target_branch_code
        FROM admission_applications aa
        LEFT JOIN admission_campaigns ac ON aa.campaign_id = ac.id
        LEFT JOIN branches b ON aa.target_branch_id = b.id
        WHERE 1=1
      `;
      const params = [];
      if (filters.campaign_id) {
        params.push(filters.campaign_id);
        sql += ` AND aa.campaign_id = $${params.length}`;
      }
      if (filters.status) {
        params.push(filters.status);
        sql += ` AND aa.status = $${params.length}`;
      }
      if (filters.search) {
        params.push(`%${filters.search}%`);
        sql += ` AND (aa.applicant_name ILIKE $${params.length} OR aa.application_number ILIKE $${params.length})`;
      }
      sql += ' ORDER BY aa.created_at DESC';
      const res = await query(sql, params);
      return res.rows;
    }

    let list = [...mockApplications];
    if (filters.campaign_id) {
      list = list.filter((a) => a.campaign_id === Number(filters.campaign_id));
    }
    if (filters.status) {
      list = list.filter((a) => a.status === filters.status);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter((a) => a.applicant_name.toLowerCase().includes(q) || a.application_number.toLowerCase().includes(q));
    }
    return list;
  }

  // -------------------------------------------------------------------
  // 3. APPLICATION VALIDATION & FINAL SUBMISSION
  // -------------------------------------------------------------------
  static async validateAndSubmitApplication(id) {
    const app = await this.getApplicationById(id);
    if (!app) throw new ApiError(404, 'Application not found.');
    if (app.status !== 'draft') {
      throw new ApiError(400, `Application has already been ${app.status}.`);
    }

    // Validation checks
    if (!app.applicant_name || !app.applicant_email || !app.applicant_phone) {
      throw new ApiError(400, 'Personal contact details are incomplete.');
    }
    if (!app.tenth_school_name || !app.tenth_board) {
      throw new ApiError(400, '10th matriculation education details are required.');
    }

    // Update status to submitted
    if (isConfigured()) {
      return await withTransaction(async (client) => {
        const upd = await client.query(
          "UPDATE admission_applications SET status = 'submitted', updated_at = NOW() WHERE id = $1 RETURNING *",
          [app.id]
        );
        await client.query(
          "INSERT INTO admission_status_history (application_id, previous_status, new_status, reason) VALUES ($1, 'draft', 'submitted', 'Candidate completed online submission')",
          [app.id]
        );
        return upd.rows[0];
      });
    }

    app.status = 'submitted';
    mockStatusHistory.push({
      id: `sh-${Date.now()}`,
      application_id: app.id,
      previous_status: 'draft',
      new_status: 'submitted',
      reason: 'Candidate completed online application submission.',
      created_at: new Date().toISOString(),
    });
    return app;
  }

  // -------------------------------------------------------------------
  // 4. DOCUMENT UPLOAD & VERIFICATION
  // -------------------------------------------------------------------
  static async uploadApplicationDocument(applicationId, documentData) {
    if (!documentData.document_type || !documentData.original_filename) {
      throw new ApiError(400, 'Document type and file name are required.');
    }

    // Validate allowed file extensions
    const allowed = ['pdf', 'jpg', 'jpeg', 'png'];
    const ext = documentData.original_filename.split('.').pop()?.toLowerCase();
    if (!allowed.includes(ext)) {
      throw new ApiError(400, `File format .${ext} is invalid. Allowed: ${allowed.join(', ')}.`);
    }

    // Validate size limit (5MB)
    const sizeKb = Number(documentData.file_size_kb || 250);
    if (sizeKb > 5120) {
      throw new ApiError(400, 'File size exceeds maximum permitted limit of 5 MB.');
    }

    const docRecord = {
      id: `doc-${Date.now()}`,
      application_id: applicationId,
      document_type: documentData.document_type,
      original_filename: documentData.original_filename,
      storage_path: `admissions/${applicationId}/${documentData.document_type}.${ext}`,
      file_size_kb: sizeKb,
      mime_type: ext === 'pdf' ? 'application/pdf' : `image/${ext === 'jpg' ? 'jpeg' : ext}`,
      verification_status: 'pending',
      rejection_reason: null,
      created_at: new Date().toISOString(),
    };

    if (isConfigured()) {
      const ins = await query(
        `INSERT INTO admission_document_uploads (application_id, document_type, original_filename, storage_path, file_size_kb, mime_type, verification_status)
         VALUES ($1, $2, $3, $4, $5, $6, 'pending') RETURNING *`,
        [docRecord.application_id, docRecord.document_type, docRecord.original_filename, docRecord.storage_path, docRecord.file_size_kb, docRecord.mime_type]
      );
      return ins.rows[0];
    }

    mockDocuments.push(docRecord);
    return docRecord;
  }

  static async verifyApplicationDocument(documentId, reviewerId = null) {
    if (isConfigured()) {
      const res = await query(
        "UPDATE admission_document_uploads SET verification_status = 'verified', reviewed_by = $1, reviewed_at = NOW() WHERE id = $2 RETURNING *",
        [reviewerId, documentId]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Document record not found.');
      return res.rows[0];
    }

    const doc = mockDocuments.find((d) => d.id === documentId);
    if (!doc) throw new ApiError(404, 'Document record not found.');
    doc.verification_status = 'verified';
    doc.reviewed_by = reviewerId || 'officer-001';
    doc.reviewed_at = new Date().toISOString();
    return doc;
  }

  static async rejectApplicationDocument(documentId, reviewerId = null, reason = '') {
    if (!reason) throw new ApiError(400, 'Rejection reason is required.');
    if (isConfigured()) {
      const res = await query(
        "UPDATE admission_document_uploads SET verification_status = 'rejected', reviewed_by = $1, rejection_reason = $2, reviewed_at = NOW() WHERE id = $3 RETURNING *",
        [reviewerId, reason, documentId]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Document record not found.');
      return res.rows[0];
    }

    const doc = mockDocuments.find((d) => d.id === documentId);
    if (!doc) throw new ApiError(404, 'Document record not found.');
    doc.verification_status = 'rejected';
    doc.rejection_reason = reason;
    doc.reviewed_by = reviewerId || 'officer-001';
    doc.reviewed_at = new Date().toISOString();
    return doc;
  }

  // -------------------------------------------------------------------
  // 5. CONFIGURABLE ELIGIBILITY EVALUATION ENGINE
  // -------------------------------------------------------------------
  static async evaluateApplicationEligibility(applicationId, reviewerId = null) {
    const app = await this.getApplicationById(applicationId);
    if (!app) throw new ApiError(404, 'Application not found.');

    const targetBranchId = app.target_branch_id || app.first_preference_branch_id || 1;
    let minPercentage = 60.00;
    if (targetBranchId === 3) minPercentage = 50.00; // Arts stream lower threshold

    const candidatePercentage = Number(app.previous_percentage || 0);
    const meetsCutoff = candidatePercentage >= minPercentage;

    const result = {
      application_id: applicationId,
      candidate_percentage: candidatePercentage,
      required_percentage: minPercentage,
      eligibility_status: meetsCutoff ? 'eligible' : 'ineligible',
      eligibility_notes: meetsCutoff
        ? `10th percentage (${candidatePercentage}%) satisfies minimum cutoff (${minPercentage}%).`
        : `10th percentage (${candidatePercentage}%) is below minimum cutoff (${minPercentage}%).`,
    };

    if (isConfigured()) {
      await query(
        'UPDATE admission_applications SET eligibility_status = $1, eligibility_notes = $2, updated_at = NOW() WHERE id = $3',
        [result.eligibility_status, result.eligibility_notes, applicationId]
      );
    } else {
      app.eligibility_status = result.eligibility_status;
      app.eligibility_notes = result.eligibility_notes;
    }

    return result;
  }

  // -------------------------------------------------------------------
  // 6. MERIT RANKING & BRANCH ALLOCATION
  // -------------------------------------------------------------------
  static async generateMeritList(campaignId) {
    let apps = await this.getApplications({ campaign_id: campaignId });
    apps = apps.filter((a) => a.status !== 'draft');

    // Sort by previous percentage descending
    apps.sort((a, b) => (Number(b.previous_percentage) || 0) - (Number(a.previous_percentage) || 0));

    apps.forEach((app, idx) => {
      app.merit_rank = idx + 1;
      app.merit_score = Number(app.previous_percentage) || 0;
    });

    return apps;
  }

  // -------------------------------------------------------------------
  // 7. ADMISSION OFFER & ACCEPTANCE WORKFLOW
  // -------------------------------------------------------------------
  static async issueAdmissionOffer(applicationId, offerData = {}, issuerId = null) {
    const app = await this.getApplicationById(applicationId);
    if (!app) throw new ApiError(404, 'Application not found.');

    const offerNumber = generateOfferNumber();
    const expiryDate = offerData.expiry_date || new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);
    const branchId = offerData.branch_id || app.target_branch_id || 1;

    const offerRecord = {
      id: `off-${Date.now()}`,
      application_id: applicationId,
      offer_number: offerNumber,
      branch_id: branchId,
      branch_name: branchId === 1 ? 'MPC' : (branchId === 2 ? 'BiPC' : 'MA'),
      academic_year_id: 1,
      issue_date: new Date().toISOString().slice(0, 10),
      expiry_date: expiryDate,
      admission_fee_amount: 5000.00,
      status: 'issued',
      conditions: offerData.conditions || 'Submit original certificates at admission desk within 15 days.',
      created_at: new Date().toISOString(),
    };

    if (isConfigured()) {
      const ins = await query(
        `INSERT INTO admission_offers (application_id, offer_number, branch_id, academic_year_id, issue_date, expiry_date, admission_fee_amount, status, conditions, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'issued', $8, $9) RETURNING *`,
        [offerRecord.application_id, offerRecord.offer_number, offerRecord.branch_id, offerRecord.academic_year_id, offerRecord.issue_date, offerRecord.expiry_date, offerRecord.admission_fee_amount, offerRecord.conditions, issuerId]
      );
      await query("UPDATE admission_applications SET status = 'offer_issued' WHERE id = $1", [applicationId]);
      return ins.rows[0];
    }

    mockOffers.push(offerRecord);
    app.status = 'offer_issued';
    return offerRecord;
  }

  static async acceptAdmissionOffer(offerId) {
    let offer = null;
    if (isConfigured()) {
      const res = await query('SELECT * FROM admission_offers WHERE id = $1 OR offer_number = $1', [offerId]);
      if (res.rows.length === 0) throw new ApiError(404, 'Admission offer not found.');
      offer = res.rows[0];
    } else {
      offer = mockOffers.find((o) => o.id === offerId || o.offer_number === offerId);
      if (!offer) throw new ApiError(404, 'Admission offer not found.');
    }

    if (offer.status === 'accepted') {
      return offer; // Idempotent
    }

    if (isConfigured()) {
      await query("UPDATE admission_offers SET status = 'accepted', response_date = NOW() WHERE id = $1", [offer.id]);
      await query("UPDATE admission_applications SET status = 'offer_accepted' WHERE id = $1", [offer.application_id]);
      offer.status = 'accepted';
      return offer;
    }

    offer.status = 'accepted';
    offer.response_date = new Date().toISOString();
    const app = mockApplications.find((a) => a.id === offer.application_id);
    if (app) app.status = 'offer_accepted';
    return offer;
  }

  // -------------------------------------------------------------------
  // 8. FINAL IDEMPOTENT STUDENT ENROLLMENT
  // -------------------------------------------------------------------
  static async enrollStudent(applicationId, enrollmentData = {}, enrolledByUserId = null) {
    const app = await this.getApplicationById(applicationId);
    if (!app) throw new ApiError(404, 'Application not found.');

    // Idempotency check: prevent duplicate student records
    if (isConfigured()) {
      const existing = await query('SELECT * FROM admission_enrollments WHERE application_id = $1', [applicationId]);
      if (existing.rows.length > 0) {
        return {
          is_duplicate: true,
          message: 'Student already enrolled idempotently.',
          enrollment: existing.rows[0],
        };
      }
    } else {
      const existing = mockEnrollments.find((e) => e.application_id === applicationId);
      if (existing) {
        return {
          is_duplicate: true,
          message: 'Student already enrolled idempotently.',
          enrollment: existing,
        };
      }
    }

    const admissionNumber = generateAdmissionNumber();
    const studentId = `stu-enrolled-${Date.now()}`;
    const branchId = enrollmentData.branch_id || app.target_branch_id || 1;
    const yearId = enrollmentData.year_id || 1;
    const sectionId = enrollmentData.section_id || 1;

    // 1. In real database, create user, student_profile, enrollment, parent link, and fee account
    if (isConfigured()) {
      return await withTransaction(async (client) => {
        // Create user
        const userRes = await client.query(
          "INSERT INTO users (full_name, email, role, phone_number) VALUES ($1, $2, 'student', $3) RETURNING id",
          [app.applicant_name, app.applicant_email, app.applicant_phone]
        );
        const createdUserId = userRes.rows[0].id;

        // Create student_profile
        const nameParts = app.applicant_name.split(' ');
        const firstName = nameParts[0] || 'Student';
        const lastName = nameParts.slice(1).join(' ') || 'Applicant';

        const spRes = await client.query(
          `INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, primary_phone, permanent_address)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
          [createdUserId, admissionNumber, firstName, lastName, app.date_of_birth, app.applicant_phone, app.permanent_address]
        );
        const createdStudentId = spRes.rows[0].id;

        // Academic enrollment
        await client.query(
          `INSERT INTO student_enrollments (student_id, academic_year_id, year_id, branch_id, section_id, status)
           VALUES ($1, 1, $2, $3, $4, 'enrolled')`,
          [createdStudentId, yearId, branchId, sectionId]
        );

        // Link Fee Account via FeeService
        const feeAccount = await FeeService.assignFeeStructureToStudent(createdStudentId, 1, {
          student_name: app.applicant_name,
          admission_number: admissionNumber,
        }, enrolledByUserId);

        // Record admission enrollment
        const enrollRes = await client.query(
          `INSERT INTO admission_enrollments (application_id, student_id, admission_number, academic_year_id, branch_id, year_id, section_id, fee_account_id, enrolled_by)
           VALUES ($1, $2, $3, 1, $4, $5, $6, $7, $8) RETURNING *`,
          [applicationId, createdStudentId, admissionNumber, branchId, yearId, sectionId, feeAccount?.id || null, enrolledByUserId]
        );

        // Update application
        await client.query(
          "UPDATE admission_applications SET status = 'enrolled', enrolled_student_id = $1, enrolled_admission_number = $2, enrolled_at = NOW() WHERE id = $3",
          [createdStudentId, admissionNumber, applicationId]
        );

        return {
          is_duplicate: false,
          enrollment: enrollRes.rows[0],
          admission_number: admissionNumber,
          student_id: createdStudentId,
        };
      });
    }

    // In-memory standalone enrollment
    const newEnrollment = {
      id: `enr-${Date.now()}`,
      application_id: applicationId,
      student_id: studentId,
      admission_number: admissionNumber,
      academic_year_id: 1,
      branch_id: branchId,
      year_id: yearId,
      section_id: sectionId,
      enrollment_date: new Date().toISOString().slice(0, 10),
      parent_linked: true,
      enrolled_by: enrolledByUserId || 'admin-001',
      created_at: new Date().toISOString(),
    };

    mockEnrollments.push(newEnrollment);

    // Link fee account in FeeService
    await FeeService.assignFeeStructureToStudent(studentId, 1, {
      student_name: app.applicant_name,
      admission_number: admissionNumber,
    });

    app.status = 'enrolled';
    app.enrolled_student_id = studentId;
    app.enrolled_admission_number = admissionNumber;
    app.enrolled_at = new Date().toISOString();

    mockStatusHistory.push({
      id: `sh-${Date.now()}`,
      application_id: applicationId,
      previous_status: 'offer_accepted',
      new_status: 'enrolled',
      reason: `Official enrollment completed. Issued Admission No: ${admissionNumber}`,
      created_at: new Date().toISOString(),
    });

    return {
      is_duplicate: false,
      enrollment: newEnrollment,
      admission_number: admissionNumber,
      student_id: studentId,
    };
  }

  // -------------------------------------------------------------------
  // 9. ADMISSION DASHBOARD & REPORTING
  // -------------------------------------------------------------------
  static async getAdmissionDashboardStats(campaignId = null) {
    const apps = await this.getApplications(campaignId ? { campaign_id: campaignId } : {});

    const total = apps.length;
    const submitted = apps.filter((a) => a.status === 'submitted').length;
    const underReview = apps.filter((a) => a.status === 'under_review').length;
    const eligible = apps.filter((a) => a.eligibility_status === 'eligible').length;
    const offersIssued = apps.filter((a) => a.status === 'offer_issued').length;
    const offersAccepted = apps.filter((a) => a.status === 'offer_accepted').length;
    const enrolled = apps.filter((a) => a.status === 'enrolled').length;

    return {
      total_applications: total,
      submitted_count: submitted,
      under_review_count: underReview,
      eligible_count: eligible,
      offers_issued_count: offersIssued,
      offers_accepted_count: offersAccepted,
      enrolled_count: enrolled,
      seat_utilization: [
        { branch: 'MPC', total_seats: 120, filled: 45, percentage: 37.5 },
        { branch: 'BiPC', total_seats: 100, filled: 38, percentage: 38.0 },
        { branch: 'MA', total_seats: 60, filled: 22, percentage: 36.7 },
      ],
    };
  }
}
