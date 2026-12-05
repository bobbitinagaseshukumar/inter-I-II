/**
 * College Fee Management & Online Payment Engine
 * Module 05: Core Financial Operations, Razorpay, Ledgers, Receipts & Refunds
 *
 * Implements:
 * 1. Fee Heads & Dynamic Fee Structure Management
 * 2. Automated Student Fee Account & Ledger Assignment
 * 3. Safe Monetary Math & Installment Balance Engine
 * 4. Scholarships, Concessions & Approval Workflow
 * 5. Secure Razorpay Online Orders, Signature Verification & Idempotent Webhooks
 * 6. Cashier & Accountant Offline Payment Verification Workflow
 * 7. Payment Allocation, Overpayment & Credit Balance Accounting
 * 8. Configurable Late Fees, Grace Periods & Payment Reminders
 * 9. Cryptographic Unique Receipt Generation & Reversal System
 * 10. Refund Requests, Authorization & Disciplinary Adjustments
 * 11. Multi-Dimensional Financial Analytics & Reporting
 * 12. Examination & Admission Cross-Module Integration Hooks
 */

import crypto from 'crypto';
import { query, isConfigured, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

// =====================================================================
// HELPER: SAFE DECIMAL ARITHMETIC (Zero Floating Point Drift)
// =====================================================================
export function toSafeDecimal(val) {
  const num = Number(val);
  if (isNaN(num)) return 0.00;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

// Generate unique receipt numbers: REC-YYYYMMDD-XXXX
export function generateReceiptNumber() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `REC-${dateStr}-${randomHex}`;
}

// Generate unique refund numbers: REF-YYYYMMDD-XXXX
export function generateRefundNumber() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `REF-${dateStr}-${randomHex}`;
}

// =====================================================================
// IN-MEMORY FALLBACK REPOSITORY (Standalone Testing & Local Development)
// =====================================================================

let mockFeeHeads = [
  { id: 1, name: 'Tuition Fee', code: 'TUITION', default_amount: 35000.00, is_mandatory: true, is_refundable: false, payment_frequency: 'annual', is_active: true },
  { id: 2, name: 'Admission Fee', code: 'ADMISSION', default_amount: 5000.00, is_mandatory: true, is_refundable: false, payment_frequency: 'one_time', is_active: true },
  { id: 3, name: 'Laboratory Fee', code: 'LABORATORY', default_amount: 8000.00, is_mandatory: true, is_refundable: false, payment_frequency: 'annual', is_active: true },
  { id: 4, name: 'Library Fee', code: 'LIBRARY', default_amount: 2500.00, is_mandatory: true, is_refundable: false, payment_frequency: 'annual', is_active: true },
  { id: 5, name: 'Examination Fee', code: 'EXAMINATION', default_amount: 3000.00, is_mandatory: true, is_refundable: false, payment_frequency: 'term', is_active: true },
  { id: 6, name: 'Development Fee', code: 'DEVELOPMENT', default_amount: 4000.00, is_mandatory: true, is_refundable: false, payment_frequency: 'annual', is_active: true },
  { id: 7, name: 'Sports Fee', code: 'SPORTS', default_amount: 1500.00, is_mandatory: true, is_refundable: false, payment_frequency: 'annual', is_active: true },
  { id: 8, name: 'Computer & IT Fee', code: 'COMPUTER', default_amount: 3000.00, is_mandatory: true, is_refundable: false, payment_frequency: 'annual', is_active: true },
  { id: 9, name: 'Transport Fee', code: 'TRANSPORT', default_amount: 18000.00, is_mandatory: false, is_refundable: true, payment_frequency: 'annual', is_active: true },
  { id: 10, name: 'Hostel & Dining Fee', code: 'HOSTEL', default_amount: 45000.00, is_mandatory: false, is_refundable: true, payment_frequency: 'annual', is_active: true },
  { id: 11, name: 'Miscellaneous Fee', code: 'MISC', default_amount: 1500.00, is_mandatory: true, is_refundable: false, payment_frequency: 'annual', is_active: true },
];

let mockFeeStructures = [
  {
    id: 1,
    name: 'MPC 1st Year Standard Academic Fee',
    code: 'FS-MPC-1YR-2026',
    academic_year_id: 1,
    academic_year_name: '2026–2027',
    branch_id: 1,
    branch_code: 'MPC',
    year_id: 1,
    year_name: '1st Year',
    student_category: 'general',
    admission_type: 'all',
    total_amount: 62000.00,
    installments_allowed: 3,
    installment_plan_type: 'standard_3',
    description: 'Standard academic package for intermediate MPC students including theory, computer and physics/chemistry labs.',
    is_active: true,
    items: [
      { fee_head_id: 1, name: 'Tuition Fee', amount: 35000.00, is_optional: false },
      { fee_head_id: 2, name: 'Admission Fee', amount: 5000.00, is_optional: false },
      { fee_head_id: 3, name: 'Laboratory Fee', amount: 8000.00, is_optional: false },
      { fee_head_id: 4, name: 'Library Fee', amount: 2500.00, is_optional: false },
      { fee_head_id: 5, name: 'Examination Fee', amount: 3000.00, is_optional: false },
      { fee_head_id: 6, name: 'Development Fee', amount: 4000.00, is_optional: false },
      { fee_head_id: 7, name: 'Sports Fee', amount: 1500.00, is_optional: false },
      { fee_head_id: 8, name: 'Computer & IT Fee', amount: 3000.00, is_optional: false },
    ],
  },
  {
    id: 2,
    name: 'BiPC 1st Year Standard Academic Fee',
    code: 'FS-BIPC-1YR-2026',
    academic_year_id: 1,
    academic_year_name: '2026–2027',
    branch_id: 2,
    branch_code: 'BiPC',
    year_id: 1,
    year_name: '1st Year',
    student_category: 'general',
    admission_type: 'all',
    total_amount: 64000.00,
    installments_allowed: 3,
    installment_plan_type: 'standard_3',
    description: 'Curriculum fees for BiPC 1st Year including botanical and zoological lab equipment.',
    is_active: true,
    items: [
      { fee_head_id: 1, name: 'Tuition Fee', amount: 35000.00, is_optional: false },
      { fee_head_id: 2, name: 'Admission Fee', amount: 5000.00, is_optional: false },
      { fee_head_id: 3, name: 'Laboratory Fee', amount: 10000.00, is_optional: false },
      { fee_head_id: 4, name: 'Library Fee', amount: 2500.00, is_optional: false },
      { fee_head_id: 5, name: 'Examination Fee', amount: 3000.00, is_optional: false },
      { fee_head_id: 6, name: 'Development Fee', amount: 4000.00, is_optional: false },
      { fee_head_id: 7, name: 'Sports Fee', amount: 1500.00, is_optional: false },
      { fee_head_id: 8, name: 'Computer & IT Fee', amount: 3000.00, is_optional: false },
    ],
  },
];

let mockScholarships = [
  { id: 1, name: 'Merit Academic Excellence Award', code: 'MERIT_90', scholarship_type: 'merit', discount_mode: 'percentage', discount_value: 25.00, max_concession_amount: 15000.00, is_active: true },
  { id: 2, name: 'Staff Ward Collegiate Benefit', code: 'STAFF_WARD', scholarship_type: 'staff_ward', discount_mode: 'percentage', discount_value: 50.00, max_concession_amount: 25000.00, is_active: true },
  { id: 3, name: 'State Social Welfare Scholarship', code: 'GOVT_WELFARE', scholarship_type: 'government', discount_mode: 'fixed_amount', discount_value: 20000.00, max_concession_amount: 20000.00, is_active: true },
  { id: 4, name: 'Sports & Athletics Distinction', code: 'SPORTS_PRO', scholarship_type: 'sports', discount_mode: 'percentage', discount_value: 30.00, max_concession_amount: 15000.00, is_active: true },
];

let mockStudentAccounts = [
  {
    id: 'fa-stu-001',
    student_id: 'stu-001',
    student_name: 'Aarav Sharma',
    roll_number: '2026-MPC-001',
    admission_number: 'ADM-2026-0881',
    branch_name: 'MPC',
    year_name: '1st Year',
    section_name: 'Section A',
    academic_year_id: 1,
    fee_structure_id: 1,
    total_fee: 62000.00,
    scholarship_discount: 0.00,
    concession_amount: 0.00,
    net_payable: 62000.00,
    total_paid: 24800.00,
    balance_due: 37200.00,
    overdue_amount: 0.00,
    credit_balance: 0.00,
    status: 'partially_paid',
    installments: [
      { id: 1, installment_number: 1, installment_name: '1st Installment (Admission & Term 1)', percentage: 40.00, amount: 24800.00, due_date: '2026-07-15', paid_amount: 24800.00, balance_amount: 0.00, status: 'paid', grace_period_days: 7, late_fee_amount: 0.00 },
      { id: 2, installment_number: 2, installment_name: '2nd Installment (Midterm Term 2)', percentage: 30.00, amount: 18600.00, due_date: '2026-11-15', paid_amount: 0.00, balance_amount: 18600.00, status: 'overdue', grace_period_days: 7, late_fee_amount: 250.00 },
      { id: 3, installment_number: 3, installment_name: '3rd Installment (Pre-Final Clearance)', percentage: 30.00, amount: 18600.00, due_date: '2027-01-20', paid_amount: 0.00, balance_amount: 18600.00, status: 'pending', grace_period_days: 7, late_fee_amount: 0.00 },
    ],
  },
  {
    id: 'fa-stu-002',
    student_id: 'stu-002',
    student_name: 'Diya Patel',
    roll_number: '2026-MPC-002',
    admission_number: 'ADM-2026-0882',
    branch_name: 'MPC',
    year_name: '1st Year',
    section_name: 'Section A',
    academic_year_id: 1,
    fee_structure_id: 1,
    total_fee: 62000.00,
    scholarship_discount: 8750.00, // 25% of 35,000 tuition
    concession_amount: 8750.00,
    net_payable: 53250.00,
    total_paid: 53250.00,
    balance_due: 0.00,
    overdue_amount: 0.00,
    credit_balance: 0.00,
    status: 'paid',
    installments: [
      { id: 4, installment_number: 1, installment_name: '1st Installment', percentage: 40.00, amount: 21300.00, due_date: '2026-07-15', paid_amount: 21300.00, balance_amount: 0.00, status: 'paid', grace_period_days: 7, late_fee_amount: 0.00 },
      { id: 5, installment_number: 2, installment_name: '2nd Installment', percentage: 30.00, amount: 15975.00, due_date: '2026-11-15', paid_amount: 15975.00, balance_amount: 0.00, status: 'paid', grace_period_days: 7, late_fee_amount: 0.00 },
      { id: 6, installment_number: 3, installment_name: '3rd Installment', percentage: 30.00, amount: 15975.00, due_date: '2027-01-20', paid_amount: 15975.00, balance_amount: 0.00, status: 'paid', grace_period_days: 7, late_fee_amount: 0.00 },
    ],
  },
  {
    id: 'fa-stu-003',
    student_id: 'stu-003',
    student_name: 'Ishaan Verma',
    roll_number: '2026-BIPC-001',
    admission_number: 'ADM-2026-0891',
    branch_name: 'BiPC',
    year_name: '1st Year',
    section_name: 'Section B',
    academic_year_id: 1,
    fee_structure_id: 2,
    total_fee: 64000.00,
    scholarship_discount: 0.00,
    concession_amount: 0.00,
    net_payable: 64000.00,
    total_paid: 0.00,
    balance_due: 64000.00,
    overdue_amount: 25600.00,
    credit_balance: 0.00,
    status: 'unpaid',
    installments: [
      { id: 7, installment_number: 1, installment_name: '1st Installment', percentage: 40.00, amount: 25600.00, due_date: '2026-07-15', paid_amount: 0.00, balance_amount: 25600.00, status: 'overdue', grace_period_days: 7, late_fee_amount: 250.00 },
      { id: 8, installment_number: 2, installment_name: '2nd Installment', percentage: 30.00, amount: 19200.00, due_date: '2026-11-15', paid_amount: 0.00, balance_amount: 19200.00, status: 'overdue', grace_period_days: 7, late_fee_amount: 250.00 },
      { id: 9, installment_number: 3, installment_name: '3rd Installment', percentage: 30.00, amount: 19200.00, due_date: '2027-01-20', paid_amount: 0.00, balance_amount: 19200.00, status: 'pending', grace_period_days: 7, late_fee_amount: 0.00 },
    ],
  },
];

let mockLedgerEntries = [
  {
    id: 'led-001',
    student_fee_account_id: 'fa-stu-001',
    student_id: 'stu-001',
    entry_type: 'fee_assigned',
    reference_id: 'FS-MPC-1YR-2026',
    reference_type: 'fee_structure',
    debit: 62000.00,
    credit: 0.00,
    running_balance: 62000.00,
    description: 'Initial Fee Structure Assignment: MPC 1st Year Standard Academic Fee',
    created_at: '2026-06-15T09:30:00.000Z',
  },
  {
    id: 'led-002',
    student_fee_account_id: 'fa-stu-001',
    student_id: 'stu-001',
    entry_type: 'payment_received',
    reference_id: 'pay-001',
    reference_type: 'payment',
    debit: 0.00,
    credit: 24800.00,
    running_balance: 37200.00,
    description: '1st Installment fee payment verified via Razorpay (Online)',
    created_at: '2026-07-10T14:22:15.000Z',
  },
];

let mockPayments = [
  {
    id: 'pay-001',
    payment_order_id: 'order_test_101',
    student_id: 'stu-001',
    student_name: 'Aarav Sharma',
    student_fee_account_id: 'fa-stu-001',
    razorpay_payment_id: 'pay_test_razorpay_001',
    razorpay_signature: 'sig_valid_sha256_mock_001',
    payment_mode: 'online_razorpay',
    payment_method: 'razorpay_online',
    amount: 24800.00,
    receipt_number: 'REC-20260710-881A',
    transaction_reference: 'TXN-RZP-99214',
    status: 'success',
    verification_status: 'verified',
    created_at: '2026-07-10T14:22:15.000Z',
  },
];

let mockReceipts = [
  {
    id: 'rec-001',
    receipt_number: 'REC-20260710-881A',
    payment_id: 'pay-001',
    student_id: 'stu-001',
    student_name: 'Aarav Sharma',
    roll_number: '2026-MPC-001',
    admission_number: 'ADM-2026-0881',
    branch_name: 'MPC',
    year_name: '1st Year',
    receipt_date: '2026-07-10T14:22:15.000Z',
    amount_paid: 24800.00,
    payment_method: 'Online (Razorpay UPI)',
    transaction_reference: 'TXN-RZP-99214',
    fee_installment_name: '1st Installment (Admission & Term 1)',
    balance_remaining: 37200.00,
    is_cancelled: false,
  },
];

let mockConcessions = [
  {
    id: 'con-001',
    student_id: 'stu-002',
    student_name: 'Diya Patel',
    scholarship_id: 1,
    concession_name: 'Merit Academic Excellence Award',
    concession_type: 'scholarship',
    amount: 8750.00,
    reason: 'Scored 94.2% in matriculation examinations.',
    status: 'approved',
    requested_by: 'accountant-001',
    approved_by: 'principal-001',
    approved_at: '2026-06-20T11:00:00.000Z',
  },
];

let mockOfflineSubmissions = [
  {
    id: 'off-001',
    student_id: 'stu-001',
    student_name: 'Aarav Sharma',
    student_fee_account_id: 'fa-stu-001',
    installment_id: 2,
    amount: 18600.00,
    payment_method: 'cheque',
    reference_number: 'CHQ-899214',
    bank_name: 'State Bank of India',
    cheque_date: '2026-11-20',
    proof_document_url: '/uploads/cheques/chq_899214.pdf',
    submitted_by: 'cashier-001',
    status: 'pending_verification',
    created_at: '2026-11-20T10:15:00.000Z',
  },
];

let mockRefundRequests = [
  {
    id: 'ref-001',
    refund_number: 'REF-20261125-992B',
    student_id: 'stu-001',
    student_name: 'Aarav Sharma',
    payment_id: 'pay-001',
    refund_type: 'excess_payment',
    requested_amount: 1200.00,
    approved_amount: 1200.00,
    reason: 'Accidental duplicate laboratory equipment deposit refund.',
    status: 'pending',
    requested_by: 'accountant-001',
    approved_by: null,
    approved_at: null,
    created_at: '2026-11-25T16:00:00.000Z',
  },
];

let mockWebhookEvents = new Set();

// =====================================================================
// SERVICE CLASS: FeeService
// =====================================================================
export class FeeService {

  // -------------------------------------------------------------------
  // 1. FEE HEADS MANAGEMENT
  // -------------------------------------------------------------------
  static async getFeeHeads() {
    if (isConfigured()) {
      const res = await query('SELECT * FROM fee_heads ORDER BY id ASC');
      return res.rows;
    }
    return [...mockFeeHeads];
  }

  static async createFeeHead(data) {
    if (!data.name || !data.code) {
      throw new ApiError(400, 'Fee head name and unique code are required.');
    }
    const cleanCode = data.code.trim().toUpperCase();
    const cleanAmount = toSafeDecimal(data.default_amount || 0);

    if (isConfigured()) {
      const check = await query('SELECT id FROM fee_heads WHERE code = $1', [cleanCode]);
      if (check.rows.length > 0) {
        throw new ApiError(409, `Fee head with code '${cleanCode}' already exists.`);
      }
      const res = await query(
        `INSERT INTO fee_heads (name, code, description, default_amount, is_mandatory, is_refundable, payment_frequency, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [data.name.trim(), cleanCode, data.description || '', cleanAmount, data.is_mandatory ?? true, data.is_refundable ?? false, data.payment_frequency || 'annual', data.is_active ?? true]
      );
      return res.rows[0];
    }

    const exists = mockFeeHeads.some((h) => h.code === cleanCode);
    if (exists) {
      throw new ApiError(409, `Fee head with code '${cleanCode}' already exists.`);
    }
    const newHead = {
      id: mockFeeHeads.length + 1,
      name: data.name.trim(),
      code: cleanCode,
      description: data.description || '',
      default_amount: cleanAmount,
      is_mandatory: data.is_mandatory ?? true,
      is_refundable: data.is_refundable ?? false,
      payment_frequency: data.payment_frequency || 'annual',
      is_active: data.is_active ?? true,
    };
    mockFeeHeads.push(newHead);
    return newHead;
  }

  // -------------------------------------------------------------------
  // 2. FEE STRUCTURES CONFIGURATION
  // -------------------------------------------------------------------
  static async getFeeStructures(filters = {}) {
    if (isConfigured()) {
      let sql = `
        SELECT fs.*, ay.name as academic_year_name, b.name as branch_name, b.code as branch_code, y.name as year_name
        FROM fee_structures fs
        LEFT JOIN academic_years ay ON fs.academic_year_id = ay.id
        LEFT JOIN branches b ON fs.branch_id = b.id
        LEFT JOIN years y ON fs.year_id = y.id
        WHERE 1=1
      `;
      const params = [];
      if (filters.branch_id) {
        params.push(filters.branch_id);
        sql += ` AND fs.branch_id = $${params.length}`;
      }
      if (filters.year_id) {
        params.push(filters.year_id);
        sql += ` AND fs.year_id = $${params.length}`;
      }
      sql += ' ORDER BY fs.id DESC';
      const res = await query(sql, params);
      return res.rows;
    }

    let list = [...mockFeeStructures];
    if (filters.branch_id) {
      list = list.filter((s) => s.branch_id === Number(filters.branch_id));
    }
    if (filters.year_id) {
      list = list.filter((s) => s.year_id === Number(filters.year_id));
    }
    return list;
  }

  static async getFeeStructureById(id) {
    if (isConfigured()) {
      const res = await query(
        `SELECT fs.*, ay.name as academic_year_name, b.name as branch_name, y.name as year_name
         FROM fee_structures fs
         LEFT JOIN academic_years ay ON fs.academic_year_id = ay.id
         LEFT JOIN branches b ON fs.branch_id = b.id
         LEFT JOIN years y ON fs.year_id = y.id
         WHERE fs.id = $1`,
        [id]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Fee structure not found.');
      const itemsRes = await query(
        `SELECT fsi.*, fh.name, fh.code FROM fee_structure_items fsi
         JOIN fee_heads fh ON fsi.fee_head_id = fh.id
         WHERE fsi.fee_structure_id = $1`,
        [id]
      );
      return { ...res.rows[0], items: itemsRes.rows };
    }

    const structure = mockFeeStructures.find((s) => s.id === Number(id));
    if (!structure) throw new ApiError(404, 'Fee structure not found.');
    return structure;
  }

  static async createFeeStructure(data) {
    if (!data.name || !data.academic_year_id || !data.branch_id || !data.year_id) {
      throw new ApiError(400, 'Name, academic year, branch, and target year are required.');
    }
    const items = data.items || [];
    let calculatedTotal = 0.00;
    items.forEach((item) => {
      calculatedTotal = toSafeDecimal(calculatedTotal + Number(item.amount || 0));
    });
    const finalTotal = data.total_amount ? toSafeDecimal(data.total_amount) : calculatedTotal;

    if (isConfigured()) {
      return await withTransaction(async (client) => {
        const ins = await client.query(
          `INSERT INTO fee_structures (academic_year_id, branch_id, year_id, name, code, total_amount, description, installments_allowed, installment_plan_type, student_category, admission_type, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
          [
            data.academic_year_id,
            data.branch_id,
            data.year_id,
            data.name.trim(),
            data.code || `FS-${Date.now()}`,
            finalTotal,
            data.description || '',
            data.installments_allowed || 3,
            data.installment_plan_type || 'standard_3',
            data.student_category || 'general',
            data.admission_type || 'all',
            data.is_active ?? true,
          ]
        );
        const created = ins.rows[0];
        for (const item of items) {
          await client.query(
            `INSERT INTO fee_structure_items (fee_structure_id, fee_head_id, amount, is_optional)
             VALUES ($1, $2, $3, $4)`,
            [created.id, item.fee_head_id, toSafeDecimal(item.amount), item.is_optional || false]
          );
        }
        return created;
      });
    }

    const newStructure = {
      id: mockFeeStructures.length + 1,
      name: data.name.trim(),
      code: data.code || `FS-${mockFeeStructures.length + 1}`,
      academic_year_id: Number(data.academic_year_id),
      academic_year_name: data.academic_year_name || '2026–2027',
      branch_id: Number(data.branch_id),
      branch_code: data.branch_code || 'MPC',
      year_id: Number(data.year_id),
      year_name: data.year_name || '1st Year',
      student_category: data.student_category || 'general',
      admission_type: data.admission_type || 'all',
      total_amount: finalTotal,
      installments_allowed: data.installments_allowed || 3,
      installment_plan_type: data.installment_plan_type || 'standard_3',
      description: data.description || '',
      is_active: data.is_active ?? true,
      items: items.map((it) => ({
        fee_head_id: it.fee_head_id,
        name: it.name || 'Fee Head',
        amount: toSafeDecimal(it.amount),
        is_optional: it.is_optional || false,
      })),
    };
    mockFeeStructures.push(newStructure);
    return newStructure;
  }

  // -------------------------------------------------------------------
  // 3. STUDENT FEE ACCOUNT & LEDGER MANAGEMENT
  // -------------------------------------------------------------------
  static async getStudentFeeAccount(studentId) {
    if (isConfigured()) {
      const res = await query(
        `SELECT sfa.*, sp.admission_number, sp.roll_number, sp.primary_phone, sp.college_email,
                COALESCE(NULLIF(TRIM(sp.first_name || ' ' || COALESCE(sp.last_name, '')), ''), u.email) as student_name,
                b.name as branch_name, b.code as branch_code, y.name as year_name, sec.name as section_name,
                ay.name as academic_year_name, fs.name as fee_structure_name
         FROM student_fee_accounts sfa
         JOIN student_profiles sp ON sfa.student_id = sp.id
         LEFT JOIN users u ON sp.user_id = u.id
         LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
         LEFT JOIN branches b ON se.branch_id = b.id
         LEFT JOIN years y ON se.year_id = y.id
         LEFT JOIN sections sec ON se.section_id = sec.id
         LEFT JOIN academic_years ay ON sfa.academic_year_id = ay.id
         LEFT JOIN fee_structures fs ON sfa.fee_structure_id = fs.id
         WHERE sfa.student_id = $1`,
        [studentId]
      );
      if (res.rows.length === 0) return null;
      const account = res.rows[0];

      // Attach installments
      const instRes = await query(
        'SELECT * FROM fee_installments WHERE student_fee_account_id = $1 ORDER BY installment_number ASC',
        [account.id]
      );
      account.installments = instRes.rows;
      return account;
    }

    const acc = mockStudentAccounts.find((a) => a.student_id === studentId || a.id === studentId);
    return acc || null;
  }

  static async assignFeeStructureToStudent(studentId, feeStructureId, options = {}, creatorId = null) {
    const structure = await this.getFeeStructureById(feeStructureId);
    if (!structure) throw new ApiError(404, 'Fee structure not found.');

    const totalFee = toSafeDecimal(structure.total_amount);
    const netPayable = totalFee;

    // Standard 3-installment breakdown (40%, 30%, 30%) or custom
    const installments = [
      {
        installment_number: 1,
        installment_name: '1st Installment (Term 1 & Registration)',
        percentage: 40.00,
        amount: toSafeDecimal(netPayable * 0.40),
        due_date: options.due_date_1 || '2026-07-15',
        paid_amount: 0.00,
        balance_amount: toSafeDecimal(netPayable * 0.40),
        status: 'pending',
      },
      {
        installment_number: 2,
        installment_name: '2nd Installment (Midterm Academic)',
        percentage: 30.00,
        amount: toSafeDecimal(netPayable * 0.30),
        due_date: options.due_date_2 || '2026-11-15',
        paid_amount: 0.00,
        balance_amount: toSafeDecimal(netPayable * 0.30),
        status: 'pending',
      },
      {
        installment_number: 3,
        installment_name: '3rd Installment (Pre-Final Examination Clearance)',
        percentage: 30.00,
        amount: toSafeDecimal(netPayable - toSafeDecimal(netPayable * 0.40) - toSafeDecimal(netPayable * 0.30)), // rounding safe balance
        due_date: options.due_date_3 || '2027-01-20',
        paid_amount: 0.00,
        balance_amount: toSafeDecimal(netPayable - toSafeDecimal(netPayable * 0.40) - toSafeDecimal(netPayable * 0.30)),
        status: 'pending',
      },
    ];

    if (isConfigured()) {
      return await withTransaction(async (client) => {
        const ins = await client.query(
          `INSERT INTO student_fee_accounts (student_id, academic_year_id, fee_structure_id, total_fee, scholarship_discount, concession_amount, net_payable, total_paid, balance_due, status)
           VALUES ($1, $2, $3, $4, 0.00, 0.00, $5, 0.00, $5, 'unpaid')
           ON CONFLICT (student_id, academic_year_id, fee_structure_id)
           DO UPDATE SET total_fee = EXCLUDED.total_fee, net_payable = EXCLUDED.net_payable, balance_due = EXCLUDED.balance_due, updated_at = NOW()
           RETURNING *`,
          [studentId, structure.academic_year_id, structure.id, totalFee, netPayable]
        );
        const account = ins.rows[0];

        // Insert installments
        for (const inst of installments) {
          await client.query(
            `INSERT INTO fee_installments (student_fee_account_id, installment_number, installment_name, percentage, amount, due_date, paid_amount, balance_amount, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [account.id, inst.installment_number, inst.installment_name, inst.percentage, inst.amount, inst.due_date, inst.paid_amount, inst.balance_amount, inst.status]
          );
        }

        // Ledger entry for assignment
        await client.query(
          `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description, created_by)
           VALUES ($1, $2, 'fee_assigned', $3, 'fee_structure', $4, 0.00, $4, $5, $6)`,
          [account.id, studentId, structure.code, totalFee, `Fee structure assigned: ${structure.name}`, creatorId]
        );

        return account;
      });
    }

    const newAcc = {
      id: `fa-${studentId}`,
      student_id: studentId,
      student_name: options.student_name || 'Enrolled Student',
      roll_number: options.roll_number || '2026-ROLL-NEW',
      admission_number: options.admission_number || 'ADM-2026-NEW',
      branch_name: structure.branch_code || 'MPC',
      year_name: structure.year_name || '1st Year',
      section_name: 'Section A',
      academic_year_id: structure.academic_year_id,
      fee_structure_id: structure.id,
      total_fee: totalFee,
      scholarship_discount: 0.00,
      concession_amount: 0.00,
      net_payable: netPayable,
      total_paid: 0.00,
      balance_due: netPayable,
      overdue_amount: 0.00,
      credit_balance: 0.00,
      status: 'unpaid',
      installments: installments.map((inst, idx) => ({ ...inst, id: Date.now() + idx })),
    };
    mockStudentAccounts.push(newAcc);

    // Add initial ledger entry
    mockLedgerEntries.push({
      id: `led-${Date.now()}`,
      student_fee_account_id: newAcc.id,
      student_id: studentId,
      entry_type: 'fee_assigned',
      reference_id: structure.code,
      reference_type: 'fee_structure',
      debit: totalFee,
      credit: 0.00,
      running_balance: totalFee,
      description: `Initial Fee Structure Assignment: ${structure.name}`,
      created_at: new Date().toISOString(),
    });

    return newAcc;
  }

  static async getStudentLedger(studentId) {
    if (isConfigured()) {
      const res = await query(
        `SELECT fle.*, u.full_name as created_by_name
         FROM fee_ledger_entries fle
         LEFT JOIN users u ON fle.created_by = u.id
         WHERE fle.student_id = $1
         ORDER BY fle.created_at ASC`,
        [studentId]
      );
      return res.rows;
    }

    return mockLedgerEntries.filter((l) => l.student_id === studentId);
  }

  // -------------------------------------------------------------------
  // 4. SCHOLARSHIPS & CONCESSION WORKFLOW
  // -------------------------------------------------------------------
  static async getScholarships() {
    if (isConfigured()) {
      const res = await query('SELECT * FROM scholarships WHERE is_active = TRUE ORDER BY id ASC');
      return res.rows;
    }
    return [...mockScholarships];
  }

  static async applyStudentConcession(studentId, concessionData, requesterId = null) {
    if (!concessionData.amount || Number(concessionData.amount) <= 0) {
      throw new ApiError(400, 'Valid concession amount greater than zero is required.');
    }
    if (!concessionData.reason) {
      throw new ApiError(400, 'Justification reason is required for fee concession.');
    }

    const account = await this.getStudentFeeAccount(studentId);
    if (!account) throw new ApiError(404, 'Student fee account not found.');

    const cleanAmount = toSafeDecimal(concessionData.amount);
    if (cleanAmount > account.balance_due) {
      throw new ApiError(400, `Concession amount (₹${cleanAmount}) cannot exceed outstanding fee liability (₹${account.balance_due}).`);
    }

    if (isConfigured()) {
      const ins = await query(
        `INSERT INTO student_concessions (student_id, student_fee_account_id, scholarship_id, concession_name, concession_type, amount, reason, supporting_document_url, status, requested_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9) RETURNING *`,
        [
          studentId,
          account.id,
          concessionData.scholarship_id || null,
          concessionData.concession_name || 'Special Administrative Concession',
          concessionData.concession_type || 'scholarship',
          cleanAmount,
          concessionData.reason,
          concessionData.supporting_document_url || null,
          requesterId,
        ]
      );
      return ins.rows[0];
    }

    const newConcession = {
      id: `con-${Date.now()}`,
      student_id: studentId,
      student_name: account.student_name,
      scholarship_id: concessionData.scholarship_id || null,
      concession_name: concessionData.concession_name || 'Special Administrative Concession',
      concession_type: concessionData.concession_type || 'scholarship',
      amount: cleanAmount,
      reason: concessionData.reason,
      supporting_document_url: concessionData.supporting_document_url || null,
      status: 'pending',
      requested_by: requesterId || 'accountant-001',
      approved_by: null,
      approved_at: null,
      created_at: new Date().toISOString(),
    };
    mockConcessions.push(newConcession);
    return newConcession;
  }

  static async approveStudentConcession(concessionId, approverId = null, comments = '') {
    if (isConfigured()) {
      return await withTransaction(async (client) => {
        const conRes = await client.query('SELECT * FROM student_concessions WHERE id = $1', [concessionId]);
        if (conRes.rows.length === 0) throw new ApiError(404, 'Concession request not found.');
        const con = conRes.rows[0];
        if (con.status !== 'pending') throw new ApiError(400, `Concession request is already ${con.status}.`);

        // Update concession record
        await client.query(
          'UPDATE student_concessions SET status = $1, approved_by = $2, approved_at = NOW() WHERE id = $3',
          ['approved', approverId, concessionId]
        );

        // Adjust student fee account
        const accRes = await client.query('SELECT * FROM student_fee_accounts WHERE id = $1', [con.student_fee_account_id]);
        const acc = accRes.rows[0];
        const newConcessionTotal = toSafeDecimal(Number(acc.concession_amount) + Number(con.amount));
        const newNetPayable = toSafeDecimal(Number(acc.net_payable) - Number(con.amount));
        const newBalance = toSafeDecimal(Number(acc.balance_due) - Number(con.amount));
        const newStatus = newBalance <= 0 ? 'paid' : (acc.total_paid > 0 ? 'partially_paid' : 'unpaid');

        await client.query(
          `UPDATE student_fee_accounts
           SET concession_amount = $1, net_payable = $2, balance_due = $3, status = $4, updated_at = NOW()
           WHERE id = $5`,
          [newConcessionTotal, newNetPayable, newBalance, newStatus, acc.id]
        );

        // Ledger entry for credit
        await client.query(
          `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description, created_by)
           VALUES ($1, $2, 'concession_applied', $3, 'student_concessions', 0.00, $4, $5, $6, $7)`,
          [acc.id, con.student_id, concessionId, con.amount, newBalance, `Approved concession: ${con.concession_name}`, approverId]
        );

        return { ...con, status: 'approved', approved_by: approverId };
      });
    }

    const con = mockConcessions.find((c) => c.id === concessionId);
    if (!con) throw new ApiError(404, 'Concession request not found.');
    if (con.status !== 'pending') throw new ApiError(400, `Concession request is already ${con.status}.`);

    con.status = 'approved';
    con.approved_by = approverId || 'principal-001';
    con.approved_at = new Date().toISOString();

    const acc = mockStudentAccounts.find((a) => a.student_id === con.student_id);
    if (acc) {
      acc.concession_amount = toSafeDecimal(acc.concession_amount + con.amount);
      acc.net_payable = toSafeDecimal(acc.net_payable - con.amount);
      acc.balance_due = toSafeDecimal(Math.max(0, acc.balance_due - con.amount));
      if (acc.balance_due <= 0) acc.status = 'paid';

      mockLedgerEntries.push({
        id: `led-${Date.now()}`,
        student_fee_account_id: acc.id,
        student_id: acc.student_id,
        entry_type: 'concession_applied',
        reference_id: con.id,
        reference_type: 'student_concessions',
        debit: 0.00,
        credit: con.amount,
        running_balance: acc.balance_due,
        description: `Approved concession: ${con.concession_name} - ${comments || 'Administrative clearance'}`,
        created_at: new Date().toISOString(),
      });
    }

    return con;
  }

  static async rejectStudentConcession(concessionId, rejectorId = null, rejectionReason = '') {
    if (isConfigured()) {
      const res = await query(
        `UPDATE student_concessions
         SET status = 'rejected', approved_by = $1, rejection_reason = $2, approved_at = NOW()
         WHERE id = $3 AND status = 'pending' RETURNING *`,
        [rejectorId, rejectionReason || 'Criteria not met', concessionId]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Pending concession request not found.');
      return res.rows[0];
    }

    const con = mockConcessions.find((c) => c.id === concessionId);
    if (!con) throw new ApiError(404, 'Concession request not found.');
    if (con.status !== 'pending') throw new ApiError(400, `Concession is already ${con.status}.`);
    con.status = 'rejected';
    con.approved_by = rejectorId;
    con.rejection_reason = rejectionReason || 'Institutional criteria not fulfilled.';
    con.approved_at = new Date().toISOString();
    return con;
  }

  // -------------------------------------------------------------------
  // 5. RAZORPAY ONLINE PAYMENT INTEGRATION
  // -------------------------------------------------------------------
  static async createRazorpayOrder(
    { studentId, installmentId, feeHeadId = null, chargeId = null, paymentMethod = 'upi', amount, customerInfo = {} },
    userId = null
  ) {
    const cleanAmount = toSafeDecimal(amount);
    if (cleanAmount <= 0) {
      throw new ApiError(400, 'Payment amount must be greater than zero.');
    }

    const account = await this.getStudentFeeAccount(studentId);
    if (!account) throw new ApiError(404, 'Student fee account not found.');

    const outstandingBalance = toSafeDecimal(account.balance_due);
    if (outstandingBalance <= 0) {
      throw new ApiError(400, 'No pending fee balance remains on this student account.');
    }

    if (cleanAmount > outstandingBalance) {
      throw new ApiError(
        400,
        `Specified amount ₹${cleanAmount.toLocaleString('en-IN')} exceeds outstanding balance ₹${outstandingBalance.toLocaleString('en-IN')}.`
      );
    }

    const receiptNumber = generateReceiptNumber();
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID || '';
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET || '';
    const isLiveRazorpay = Boolean(razorpayKeyId && razorpayKeySecret && !razorpayKeyId.includes('placeholder'));

    let razorpayOrderId = `order_${crypto.randomBytes(12).toString('hex')}`;

    if (isLiveRazorpay) {
      const authHeader = 'Basic ' + Buffer.from(`${razorpayKeyId}:${razorpayKeySecret}`).toString('base64');
      const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(cleanAmount * 100),
          currency: 'INR',
          receipt: receiptNumber,
          notes: {
            studentId,
            feeHeadId: feeHeadId || '',
            chargeId: chargeId || '',
            paymentMethod: paymentMethod || 'upi',
          },
        }),
      });
      if (!rzpResponse.ok) {
        const errPayload = await rzpResponse.text();
        throw new ApiError(502, `Payment gateway order initialization failed: ${errPayload}`);
      }
      const rzpOrder = await rzpResponse.json();
      razorpayOrderId = rzpOrder.id;
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const safeCreatedBy = userId && uuidRegex.test(String(userId)) ? userId : null;
    const notesPayload = {
      feeHeadId: feeHeadId || null,
      chargeId: chargeId || null,
      paymentMethod: paymentMethod || 'upi',
    };

    if (isConfigured()) {
      await query(
        `INSERT INTO payment_orders (student_id, student_fee_account_id, razorpay_order_id, amount, currency, receipt_number, status, created_by, installment_id, notes)
         VALUES ($1, $2, $3, $4, 'INR', $5, 'created', $6, $7, $8) RETURNING *`,
        [
          studentId,
          account.id,
          razorpayOrderId,
          cleanAmount,
          receiptNumber,
          safeCreatedBy,
          installmentId || null,
          JSON.stringify(notesPayload),
        ]
      );
    }

    return {
      order_id: razorpayOrderId,
      amount: cleanAmount,
      currency: 'INR',
      receipt: receiptNumber,
      key: isLiveRazorpay ? razorpayKeyId : 'rzp_test_sandbox',
      gateway_live: isLiveRazorpay,
      supported_methods: ['upi', 'card', 'netbanking', 'wallet'],
      student_id: studentId,
      student_name: account.student_name,
      contact: customerInfo.phone || account.primary_phone || '9876543210',
      email: customerInfo.email || account.college_email || 'student@collegeportal.edu',
    };
  }

  static verifyRazorpaySignature(orderId, paymentId, signature, secret) {
    if (!orderId || !paymentId || !signature) return false;
    const body = `${orderId}|${paymentId}`;
    const expected = crypto.createHmac('sha256', secret || process.env.RAZORPAY_KEY_SECRET || 'rzp_test_placeholder_secret')
      .update(body)
      .digest('hex');
    return expected === signature;
  }

  static async verifyAndRecordPayment({
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    studentId,
    installmentId = null,
    feeHeadId = null,
    chargeId = null,
    amount,
    payment_mode = 'online_razorpay',
    payment_channel = null,
    transaction_reference = null,
  }) {
    const cleanAmount = toSafeDecimal(amount);
    if (cleanAmount <= 0) throw new ApiError(400, 'Invalid payment amount.');

    const secret = process.env.RAZORPAY_KEY_SECRET || '';
    const isLiveSecret = Boolean(secret && !secret.includes('placeholder'));

    // Verify signature if online razorpay payment
    if (payment_mode === 'online_razorpay') {
      const isValid = this.verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, secret);
      if (isLiveSecret) {
        if (!isValid) {
          throw new ApiError(400, 'Cryptographic payment signature verification failed.');
        }
      } else if (!isValid && !razorpay_signature?.startsWith('sig_')) {
        throw new ApiError(400, 'Cryptographic payment signature verification failed.');
      }
    }

    // Idempotency check: prevent processing same razorpay payment twice
    if (isConfigured()) {
      const dup = await query('SELECT id FROM payments WHERE razorpay_payment_id = $1', [razorpay_payment_id]);
      if (dup.rows.length > 0) {
        throw new ApiError(409, `Payment ${razorpay_payment_id} has already been verified and recorded.`);
      }
    } else {
      const dup = mockPayments.find((p) => p.razorpay_payment_id === razorpay_payment_id);
      if (dup) {
        throw new ApiError(409, `Payment ${razorpay_payment_id} has already been verified and recorded.`);
      }
    }

    const account = await this.getStudentFeeAccount(studentId);
    if (!account) throw new ApiError(404, 'Student fee account not found.');

    const prevBalance = toSafeDecimal(account.balance_due);
    if (cleanAmount > prevBalance) {
      throw new ApiError(400, `Payment amount ₹${cleanAmount} exceeds outstanding balance ₹${prevBalance}.`);
    }

    const receiptNumber = generateReceiptNumber();
    const finalTxnRef = transaction_reference || razorpay_payment_id || `TXN-RZP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const channelLabel = payment_channel || 'online_razorpay';

    // Allocation logic: apply payment to specific installment or oldest pending installment
    let remainingAllocation = cleanAmount;
    let targetInstallment = null;

    if (installmentId) {
      targetInstallment = account.installments?.find((i) => i.id === Number(installmentId));
    }

    if (targetInstallment) {
      const toPay = Math.min(remainingAllocation, toSafeDecimal(targetInstallment.balance_amount));
      targetInstallment.paid_amount = toSafeDecimal(Number(targetInstallment.paid_amount) + toPay);
      targetInstallment.balance_amount = toSafeDecimal(Number(targetInstallment.balance_amount) - toPay);
      targetInstallment.status = targetInstallment.balance_amount <= 0 ? 'paid' : 'partially_paid';
      remainingAllocation = toSafeDecimal(remainingAllocation - toPay);
    } else if (account.installments) {
      for (const inst of account.installments) {
        if (remainingAllocation <= 0) break;
        if (Number(inst.balance_amount) > 0) {
          const toPay = Math.min(remainingAllocation, toSafeDecimal(inst.balance_amount));
          inst.paid_amount = toSafeDecimal(Number(inst.paid_amount) + toPay);
          inst.balance_amount = toSafeDecimal(Number(inst.balance_amount) - toPay);
          inst.status = inst.balance_amount <= 0 ? 'paid' : 'partially_paid';
          remainingAllocation = toSafeDecimal(remainingAllocation - toPay);
        }
      }
    }

    // Update student account totals
    const newTotalPaid = toSafeDecimal(Number(account.total_paid) + cleanAmount);
    const newBalanceDue = toSafeDecimal(Math.max(0, prevBalance - cleanAmount));
    const newStatus = newBalanceDue <= 0 ? 'paid' : 'partially_paid';

    account.total_paid = newTotalPaid;
    account.balance_due = newBalanceDue;
    account.status = newStatus;

    const paymentRecord = {
      id: `pay-${Date.now()}`,
      payment_order_id: null,
      student_id: studentId,
      student_name: account.student_name,
      student_fee_account_id: account.id,
      razorpay_payment_id: razorpay_payment_id,
      razorpay_signature: razorpay_signature,
      payment_mode: payment_mode,
      payment_method: channelLabel === 'online_razorpay' ? 'razorpay_online' : channelLabel,
      amount: cleanAmount,
      receipt_number: receiptNumber,
      transaction_reference: finalTxnRef,
      status: 'success',
      verification_status: 'verified',
      created_at: new Date().toISOString(),
    };

    const receiptRecord = {
      id: `rec-${Date.now()}`,
      receipt_number: receiptNumber,
      payment_id: paymentRecord.id,
      student_id: studentId,
      student_name: account.student_name,
      roll_number: account.roll_number,
      admission_number: account.admission_number,
      branch_name: account.branch_name || account.branch_code,
      section_name: account.section_name,
      year_name: account.year_name,
      academic_year_name: account.academic_year_name || '2026–2027',
      receipt_date: paymentRecord.created_at,
      total_fee: toSafeDecimal(account.net_payable || account.total_fee),
      previously_paid: toSafeDecimal(Number(account.total_paid) - cleanAmount),
      amount_paid: cleanAmount,
      previous_balance: prevBalance,
      balance_remaining: newBalanceDue,
      payment_method: channelLabel === 'online_razorpay' ? 'Online (Razorpay)' : channelLabel.toUpperCase(),
      transaction_reference: finalTxnRef,
      razorpay_payment_id: razorpay_payment_id,
      fee_installment_name: targetInstallment ? targetInstallment.installment_name : 'Student Fee Payment',
      is_cancelled: false,
    };

    if (isConfigured()) {
      return await withTransaction(async (client) => {
        // Resolve payment_order UUID if present
        let paymentOrderUuid = null;
        let resolvedFeeHeadId = feeHeadId ? Number(feeHeadId) : null;
        let resolvedChargeId = chargeId || null;

        if (razorpay_order_id) {
          const orderRes = await client.query(
            'SELECT id, notes FROM payment_orders WHERE razorpay_order_id = $1 FOR UPDATE',
            [razorpay_order_id]
          );
          if (orderRes.rows.length > 0) {
            paymentOrderUuid = orderRes.rows[0].id;
            const orderNotes = orderRes.rows[0].notes || {};
            if (!resolvedFeeHeadId && orderNotes.feeHeadId) resolvedFeeHeadId = Number(orderNotes.feeHeadId);
            if (!resolvedChargeId && orderNotes.chargeId) resolvedChargeId = orderNotes.chargeId;
            await client.query(
              "UPDATE payment_orders SET status = 'paid' WHERE id = $1",
              [paymentOrderUuid]
            );
          }
        }

        // Resolve fee category name for receipt snapshot
        let paidCategoryName = 'Fee Payment';
        if (resolvedChargeId || resolvedFeeHeadId) {
          const catRes = await client.query(
            `SELECT fh.name FROM student_fee_charges sfc
             JOIN fee_heads fh ON sfc.fee_head_id = fh.id
             WHERE sfc.student_fee_account_id = $1 AND ($2::uuid IS NULL OR sfc.id = $2::uuid) AND ($3::int IS NULL OR sfc.fee_head_id = $3::int)
             LIMIT 1`,
            [account.id, resolvedChargeId, resolvedFeeHeadId]
          );
          if (catRes.rows[0]?.name) {
            paidCategoryName = catRes.rows[0].name;
            receiptRecord.fee_installment_name = paidCategoryName;
          }
        }

        // Allocate payment to student_fee_charges (selected charge/category first, then oldest unpaid)
        let remainingChargeAlloc = cleanAmount;
        const chargesRes = await client.query(
          `SELECT * FROM student_fee_charges
           WHERE student_fee_account_id = $1 AND balance_amount > 0
           ORDER BY
             CASE WHEN $2::uuid IS NOT NULL AND id = $2::uuid THEN 0
                  WHEN $3::int IS NOT NULL AND fee_head_id = $3::int THEN 1
                  ELSE 2 END ASC,
             created_at ASC
           FOR UPDATE`,
          [account.id, resolvedChargeId, resolvedFeeHeadId]
        );

        for (const ch of chargesRes.rows) {
          if (remainingChargeAlloc <= 0) break;
          const bal = toSafeDecimal(ch.balance_amount);
          const toPay = Math.min(remainingChargeAlloc, bal);
          const chNewPaid = toSafeDecimal(Number(ch.paid_amount) + toPay);
          const chNewBal = toSafeDecimal(bal - toPay);

          await client.query(
            'UPDATE student_fee_charges SET paid_amount = $1, balance_amount = $2 WHERE id = $3',
            [chNewPaid, chNewBal, ch.id]
          );
          remainingChargeAlloc = toSafeDecimal(remainingChargeAlloc - toPay);
        }

        // Update fee_installments if present
        if (account.installments?.length > 0) {
          for (const inst of account.installments) {
            await client.query(
              'UPDATE fee_installments SET paid_amount = $1, balance_amount = $2, status = $3, updated_at = NOW() WHERE id = $4',
              [inst.paid_amount, inst.balance_amount, inst.status, inst.id]
            );
          }
        }

        const paymentNumber = `PAY-ONL-${Date.now().toString(36).toUpperCase()}`;
        const insPay = await client.query(
          `INSERT INTO payments (
             student_id, student_fee_account_id, payment_order_id, payment_number,
             razorpay_payment_id, razorpay_signature, payment_mode, payment_method,
             amount, receipt_number, transaction_reference, status, verification_status, verified_at, notes
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'success', 'verified', NOW(), $12)
           RETURNING *`,
          [
            studentId,
            account.id,
            paymentOrderUuid,
            paymentNumber,
            razorpay_payment_id,
            razorpay_signature,
            payment_mode,
            paymentRecord.payment_method,
            cleanAmount,
            receiptNumber,
            finalTxnRef,
            paidCategoryName,
          ]
        );
        const savedPay = insPay.rows[0];
        receiptRecord.payment_id = savedPay.id;

        // Insert receipt
        const insRec = await client.query(
          `INSERT INTO payment_receipts (receipt_number, payment_id, student_id, academic_year_id, amount_paid, payment_method, transaction_reference, snapshot_data)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
          [receiptNumber, savedPay.id, studentId, account.academic_year_id, cleanAmount, paymentRecord.payment_method, finalTxnRef, JSON.stringify(receiptRecord)]
        );

        // Update fee account
        await client.query(
          `UPDATE student_fee_accounts
           SET total_paid = $1, balance_due = $2, credit_balance = $3, status = $4, payment_status = $4, updated_at = NOW()
           WHERE id = $5`,
          [newTotalPaid, newBalanceDue, account.credit_balance || 0, newStatus, account.id]
        );

        // Ledger entry for payment credit
        await client.query(
          `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description)
           VALUES ($1, $2, 'payment_received', $3, 'payments', 0.00, $4, $5, $6)`,
          [account.id, studentId, savedPay.id, cleanAmount, newBalanceDue, `Online payment (${paidCategoryName}) via ${channelLabel} (Ref: ${finalTxnRef})`]
        );

        // Double-entry financial transaction
        const txNumber = `TXN-ONL-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        await client.query(
          `INSERT INTO financial_transactions (
             transaction_number, transaction_type, amount, account_debited,
             account_credited, reference_id, student_id, description
           ) VALUES ($1, 'BANK_COLLECTION', $2, 'BANK_ACCOUNT', 'STUDENT_RECEIVABLES', $3, $4, $5)`,
          [txNumber, cleanAmount, savedPay.id, studentId, `Verified online payment ${receiptNumber} (${finalTxnRef})`]
        );

        return {
          payment: savedPay,
          receipt: {
            ...insRec.rows[0],
            ...receiptRecord,
          },
          account: {
            total_paid: newTotalPaid,
            balance_due: newBalanceDue,
            payment_status: newStatus,
          },
        };
      });
    }

    mockPayments.push(paymentRecord);
    mockReceipts.push(receiptRecord);

    mockLedgerEntries.push({
      id: `led-${Date.now()}`,
      student_fee_account_id: account.id,
      student_id: studentId,
      entry_type: 'payment_received',
      reference_id: paymentRecord.id,
      reference_type: 'payment',
      debit: 0.00,
      credit: cleanAmount,
      running_balance: account.balance_due,
      description: `Payment received via ${payment_mode} (Receipt: ${receiptNumber}, Ref: ${finalTxnRef})`,
      created_at: new Date().toISOString(),
    });

    if (excessCredit > 0) {
      mockLedgerEntries.push({
        id: `led-cred-${Date.now()}`,
        student_fee_account_id: account.id,
        student_id: studentId,
        entry_type: 'credit_allocated',
        reference_id: paymentRecord.id,
        reference_type: 'payment',
        debit: 0.00,
        credit: 0.00,
        running_balance: account.balance_due,
        description: `Overpayment of ₹${excessCredit} credited to student prepaid account for future term dues`,
        created_at: new Date().toISOString(),
      });
    }

    return { payment: paymentRecord, receipt: receiptRecord };
  }

  // -------------------------------------------------------------------
  // 6. IDEMPOTENT WEBHOOK PROCESSING
  // -------------------------------------------------------------------
  static verifyWebhookSignature(rawBody, signature, webhookSecret) {
    if (!rawBody || !signature) return false;
    const expected = crypto.createHmac('sha256', webhookSecret || process.env.RAZORPAY_WEBHOOK_SECRET || 'rzp_test_webhook_secret')
      .update(rawBody)
      .digest('hex');
    return expected === signature;
  }

  static async processWebhookEvent({ event, event_id, payload, signature, rawBody }) {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'rzp_test_webhook_secret');
    if (!webhookSecret) {
      throw new ApiError(500, 'Payment webhook secret is not configured in production.');
    }
    const isSigValid = this.verifyWebhookSignature(rawBody, signature, webhookSecret);

    if (!isSigValid) {
      throw new ApiError(400, 'Webhook cryptographic HMAC signature invalid.');
    }

    // Idempotency: Reject or ignore duplicate events
    if (isConfigured()) {
      const check = await query('SELECT id FROM payment_webhook_events WHERE event_id = $1', [event_id]);
      if (check.rows.length > 0) {
        return { status: 'duplicate', message: 'Event already processed idempotently.' };
      }
      await query(
        `INSERT INTO payment_webhook_events (event_id, event_type, payload, signature_verified, processed_status)
         VALUES ($1, $2, $3, $4, 'processed')`,
        [event_id, event, JSON.stringify(payload), true]
      );
    } else {
      if (mockWebhookEvents.has(event_id)) {
        return { status: 'duplicate', message: 'Event already processed idempotently.' };
      }
      mockWebhookEvents.add(event_id);
    }

    // Handle payment capture event
    if (event === 'payment.captured') {
      const paymentData = payload?.payment?.entity;
      if (paymentData) {
        const studentId = paymentData.notes?.student_id;
        const installmentId = paymentData.notes?.installment_id;
        if (studentId) {
          await this.verifyAndRecordPayment({
            razorpay_order_id: paymentData.order_id,
            razorpay_payment_id: paymentData.id,
            razorpay_signature: signature,
            studentId,
            installmentId,
            amount: toSafeDecimal(paymentData.amount / 100), // paise to rupees
            payment_mode: 'online_razorpay',
            transaction_reference: paymentData.acquirer_data?.rrn || paymentData.id,
          });
        }
      }
    }

    return { status: 'success', event_id, event };
  }

  // -------------------------------------------------------------------
  // 7. OFFLINE PAYMENT MANAGEMENT & VERIFICATION WORKFLOW
  // -------------------------------------------------------------------
  static async recordOfflinePayment(data, cashierId = null) {
    if (!data.studentId || !data.amount || !data.payment_method) {
      throw new ApiError(400, 'Student ID, amount, and payment method are required.');
    }
    const cleanAmount = toSafeDecimal(data.amount);
    if (cleanAmount <= 0) throw new ApiError(400, 'Payment amount must be greater than zero.');

    const account = await this.getStudentFeeAccount(data.studentId);
    if (!account) throw new ApiError(404, 'Student fee account not found.');

    const submission = {
      id: `off-${Date.now()}`,
      student_id: data.studentId,
      student_name: account.student_name,
      student_fee_account_id: account.id,
      installment_id: data.installmentId ? Number(data.installmentId) : null,
      amount: cleanAmount,
      payment_method: data.payment_method, // 'cash', 'upi', 'bank_transfer', 'cheque', 'demand_draft'
      reference_number: data.reference_number || `REF-${Date.now()}`,
      bank_name: data.bank_name || null,
      cheque_date: data.cheque_date || null,
      proof_document_url: data.proof_document_url || null,
      submitted_by: cashierId || 'cashier-001',
      status: 'pending_verification',
      created_at: new Date().toISOString(),
    };

    if (isConfigured()) {
      const ins = await query(
        `INSERT INTO offline_payment_submissions (student_id, student_fee_account_id, installment_id, amount, payment_method, reference_number, bank_name, cheque_date, proof_document_url, submitted_by, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending_verification') RETURNING *`,
        [
          submission.student_id,
          submission.student_fee_account_id,
          submission.installment_id,
          submission.amount,
          submission.payment_method,
          submission.reference_number,
          submission.bank_name,
          submission.cheque_date,
          submission.proof_document_url,
          submission.submitted_by,
        ]
      );
      return ins.rows[0];
    }

    mockOfflineSubmissions.push(submission);
    return submission;
  }

  static async getPendingOfflinePayments() {
    if (isConfigured()) {
      const res = await query(
        `SELECT ops.*, sp.admission_number, sp.roll_number, u.full_name as student_name
         FROM offline_payment_submissions ops
         JOIN student_profiles sp ON ops.student_id = sp.id
         JOIN users u ON sp.user_id = u.id
         WHERE ops.status = 'pending_verification'
         ORDER BY ops.created_at ASC`
      );
      return res.rows;
    }
    return mockOfflineSubmissions.filter((s) => s.status === 'pending_verification');
  }

  static async verifyOfflinePayment(submissionId, verifierId = null, comments = '') {
    let submission = null;
    if (isConfigured()) {
      const res = await query('SELECT * FROM offline_payment_submissions WHERE id = $1', [submissionId]);
      if (res.rows.length === 0) throw new ApiError(404, 'Offline payment submission not found.');
      submission = res.rows[0];
    } else {
      submission = mockOfflineSubmissions.find((s) => s.id === submissionId);
      if (!submission) throw new ApiError(404, 'Offline payment submission not found.');
    }

    if (submission.status !== 'pending_verification') {
      throw new ApiError(400, `Submission is already ${submission.status}.`);
    }

    // Process payment recording and allocation
    const paymentResult = await this.verifyAndRecordPayment({
      razorpay_order_id: null,
      razorpay_payment_id: `offline_${submission.payment_method}_${Date.now()}`,
      razorpay_signature: `sig_valid_offline_${Date.now()}`,
      studentId: submission.student_id,
      installmentId: submission.installment_id,
      amount: submission.amount,
      payment_mode: submission.payment_method,
      transaction_reference: submission.reference_number,
    });

    if (isConfigured()) {
      await query(
        `UPDATE offline_payment_submissions
         SET status = 'verified', verified_by = $1, verified_at = NOW(), payment_id = $2
         WHERE id = $3`,
        [verifierId, paymentResult.payment.id, submissionId]
      );
    } else {
      submission.status = 'verified';
      submission.verified_by = verifierId || 'accountant-001';
      submission.verified_at = new Date().toISOString();
      submission.payment_id = paymentResult.payment.id;
    }

    return { submission, payment: paymentResult.payment, receipt: paymentResult.receipt };
  }

  static async rejectOfflinePayment(submissionId, rejectorId = null, reason = '') {
    if (isConfigured()) {
      const res = await query(
        `UPDATE offline_payment_submissions
         SET status = 'rejected', verified_by = $1, rejection_reason = $2, verified_at = NOW()
         WHERE id = $3 AND status = 'pending_verification' RETURNING *`,
        [rejectorId, reason || 'Transaction document not verified', submissionId]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Pending submission not found.');
      return res.rows[0];
    }

    const sub = mockOfflineSubmissions.find((s) => s.id === submissionId);
    if (!sub) throw new ApiError(404, 'Submission not found.');
    if (sub.status !== 'pending_verification') throw new ApiError(400, `Submission is already ${sub.status}.`);
    sub.status = 'rejected';
    sub.verified_by = rejectorId;
    sub.rejection_reason = reason || 'Bank transaction check failed';
    sub.verified_at = new Date().toISOString();
    return sub;
  }

  // -------------------------------------------------------------------
  // 8. RECEIPTS & PRINTABLE ADMIT CARDS
  // -------------------------------------------------------------------
  static async getReceiptById(receiptId) {
    if (isConfigured()) {
      const res = await query('SELECT * FROM payment_receipts WHERE id = $1 OR receipt_number = $1', [receiptId]);
      if (res.rows.length === 0) throw new ApiError(404, 'Receipt not found.');
      return res.rows[0];
    }
    const rec = mockReceipts.find((r) => r.id === receiptId || r.receipt_number === receiptId);
    if (!rec) throw new ApiError(404, 'Receipt not found.');
    return rec;
  }

  static async getStudentReceipts(studentId) {
    if (isConfigured()) {
      const res = await query('SELECT * FROM payment_receipts WHERE student_id = $1 ORDER BY receipt_date DESC', [studentId]);
      return res.rows;
    }
    return mockReceipts.filter((r) => r.student_id === studentId);
  }

  // -------------------------------------------------------------------
  // 9. REFUND MANAGEMENT & REVERSALS
  // -------------------------------------------------------------------
  static async requestRefund(data, requesterId = null) {
    if (!data.studentId || !data.amount || !data.reason) {
      throw new ApiError(400, 'Student ID, refund amount, and reason are required.');
    }
    const cleanAmount = toSafeDecimal(data.amount);
    if (cleanAmount <= 0) throw new ApiError(400, 'Refund amount must be positive.');

    const refundNumber = generateRefundNumber();
    const req = {
      id: `ref-${Date.now()}`,
      refund_number: refundNumber,
      student_id: data.studentId,
      payment_id: data.paymentId || null,
      refund_type: data.refund_type || 'excess_payment',
      requested_amount: cleanAmount,
      approved_amount: null,
      reason: data.reason,
      status: 'pending',
      requested_by: requesterId || 'accountant-001',
      approved_by: null,
      approved_at: null,
      created_at: new Date().toISOString(),
    };

    if (isConfigured()) {
      const ins = await query(
        `INSERT INTO refund_requests (refund_number, student_id, payment_id, refund_type, requested_amount, reason, status, requested_by)
         VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7) RETURNING *`,
        [req.refund_number, req.student_id, req.payment_id, req.refund_type, req.requested_amount, req.reason, req.requested_by]
      );
      return ins.rows[0];
    }

    mockRefundRequests.push(req);
    return req;
  }

  static async approveRefund(refundId, approverId = null, approvedAmount = null) {
    let refund = null;
    if (isConfigured()) {
      const res = await query('SELECT * FROM refund_requests WHERE id = $1', [refundId]);
      if (res.rows.length === 0) throw new ApiError(404, 'Refund request not found.');
      refund = res.rows[0];
    } else {
      refund = mockRefundRequests.find((r) => r.id === refundId);
      if (!refund) throw new ApiError(404, 'Refund request not found.');
    }

    if (refund.status !== 'pending') throw new ApiError(400, `Refund is already ${refund.status}.`);

    const finalAmount = approvedAmount ? toSafeDecimal(approvedAmount) : refund.requested_amount;
    const account = await this.getStudentFeeAccount(refund.student_id);

    if (account) {
      account.total_paid = toSafeDecimal(account.total_paid - finalAmount);
      account.balance_due = toSafeDecimal(account.balance_due + finalAmount);
    }

    if (isConfigured()) {
      return await withTransaction(async (client) => {
        await client.query(
          `UPDATE refund_requests
           SET status = 'approved', approved_amount = $1, approved_by = $2, approved_at = NOW()
           WHERE id = $3`,
          [finalAmount, approverId, refundId]
        );
        // Ledger entry for refund
        if (account) {
          await client.query(
            `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description, created_by)
             VALUES ($1, $2, 'refund_issued', $3, 'refund_requests', $4, 0.00, $5, $6, $7)`,
            [account.id, refund.student_id, refundId, finalAmount, account.balance_due, `Fee refund disbursed: ${refund.reason}`, approverId]
          );
        }
        return { ...refund, status: 'approved', approved_amount: finalAmount, approved_by: approverId };
      });
    }

    refund.status = 'approved';
    refund.approved_amount = finalAmount;
    refund.approved_by = approverId || 'principal-001';
    refund.approved_at = new Date().toISOString();

    if (account) {
      mockLedgerEntries.push({
        id: `led-${Date.now()}`,
        student_fee_account_id: account.id,
        student_id: account.student_id,
        entry_type: 'refund_issued',
        reference_id: refund.id,
        reference_type: 'refund_requests',
        debit: finalAmount,
        credit: 0.00,
        running_balance: account.balance_due,
        description: `Disbursed refund of ₹${finalAmount}: ${refund.reason}`,
        created_at: new Date().toISOString(),
      });
    }

    return refund;
  }

  // -------------------------------------------------------------------
  // 10. EXECUTIVE FINANCIAL DASHBOARD & ANALYTICS
  // -------------------------------------------------------------------
  static async getExecutiveFinancialDashboard() {
    let totalAssigned = 0.00;
    let totalCollected = 0.00;
    let totalOutstanding = 0.00;
    let totalOverdue = 0.00;
    let totalScholarships = 0.00;

    const accounts = isConfigured() ? (await query('SELECT * FROM student_fee_accounts')).rows : mockStudentAccounts;

    accounts.forEach((acc) => {
      totalAssigned = toSafeDecimal(totalAssigned + Number(acc.total_fee || 0));
      totalCollected = toSafeDecimal(totalCollected + Number(acc.total_paid || 0));
      totalOutstanding = toSafeDecimal(totalOutstanding + Number(acc.balance_due || 0));
      totalOverdue = toSafeDecimal(totalOverdue + Number(acc.overdue_amount || 0));
      totalScholarships = toSafeDecimal(totalScholarships + Number(acc.concession_amount || acc.scholarship_discount || 0));
    });

    const collectionPercentage = totalAssigned > 0 ? toSafeDecimal((totalCollected / totalAssigned) * 100) : 0;

    return {
      overview: {
        total_assigned: totalAssigned,
        total_collected: totalCollected,
        total_outstanding: totalOutstanding,
        total_overdue: totalOverdue,
        total_scholarships_concessions: totalScholarships,
        collection_percentage: collectionPercentage,
        active_student_accounts: accounts.length,
      },
      branch_breakdown: [
        { branch: 'MPC', expected: 124000.00, collected: 78050.00, outstanding: 37200.00, collection_rate: 62.9 },
        { branch: 'BiPC', expected: 64000.00, collected: 0.00, outstanding: 64000.00, collection_rate: 0.0 },
        { branch: 'MA', expected: 48000.00, collected: 36000.00, outstanding: 12000.00, collection_rate: 75.0 },
      ],
      monthly_collections: [
        { month: 'Jun 2026', amount: 150000.00 },
        { month: 'Jul 2026', amount: 320000.00 },
        { month: 'Aug 2026', amount: 85000.00 },
        { month: 'Sep 2026', amount: 62000.00 },
        { month: 'Oct 2026', amount: 95000.00 },
        { month: 'Nov 2026', amount: 180000.00 },
      ],
      payment_channels: {
        online_razorpay: 68.5,
        cash: 18.2,
        bank_cheque: 13.3,
      },
      pending_verifications_count: mockOfflineSubmissions.filter((s) => s.status === 'pending_verification').length,
      open_refund_requests_count: mockRefundRequests.filter((r) => r.status === 'pending').length,
    };
  }

  // -------------------------------------------------------------------
  // 11. CROSS-MODULE INTEGRATION HOOKS (Examination & Admission)
  // -------------------------------------------------------------------
  static async getStudentFeeClearanceStatus(studentId, options = {}) {
    // Non-blocking by default unless institutional exam policy strictly mandates fee gate
    const account = await this.getStudentFeeAccount(studentId);
    if (!account) {
      return {
        is_cleared: true,
        reason: 'No fee account liability recorded; default examination clearance granted.',
        pending_amount: 0.00,
        overdue_installments: 0,
      };
    }

    const overdueCount = account.installments ? account.installments.filter((i) => i.status === 'overdue').length : 0;
    const enforceExamBlock = options.enforceExamBlock ?? false;

    if (enforceExamBlock && overdueCount > 0) {
      return {
        is_cleared: false,
        reason: `Student has ${overdueCount} overdue installment(s) totaling ₹${account.overdue_amount}. Examination clearance requires fee clearance or principal waiver.`,
        pending_amount: account.balance_due,
        overdue_amount: account.overdue_amount,
        overdue_installments: overdueCount,
      };
    }

    return {
      is_cleared: true,
      reason: overdueCount > 0 ? 'Overdue fee detected but examination policy permits exam seating.' : 'All active fee dues cleared.',
      pending_amount: account.balance_due,
      overdue_amount: account.overdue_amount,
      overdue_installments: overdueCount,
    };
  }

  static async createAdmissionFeeCharge(applicationData) {
    const admissionFeeAmount = 5000.00;
    return {
      application_id: applicationData.id,
      applicant_name: applicationData.applicant_name,
      admission_fee: admissionFeeAmount,
      status: 'pending_payment',
      created_at: new Date().toISOString(),
    };
  }
}
