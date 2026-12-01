/**
 * Advanced College Fee Collection & Accounting Management Service
 * Module 15: Student Ledgers, Section-Wise Fees, Admission Agreements,
 *            Cash Registers, UTR Verifications, Receipts & Chairman Financial Supervision
 */

import crypto from 'crypto';
import { query, isConfigured, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { toSafeDecimal, generateReceiptNumber } from './fee.service.js';

export function generateCashReference() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CASH-${dateStr}-${randomHex}`;
}

export function generateTransactionNumber(prefix = 'TXN') {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${dateStr}-${randomHex}`;
}

export class AdvancedAccountingService {

  // =====================================================================
  // 1. ACCOUNTANT DASHBOARD & COLLECTION METRICS
  // =====================================================================
  static async getAccountantDashboard(accountantUserId = null) {
    if (!isConfigured()) {
      return {
        todayCollection: 15500,
        todayCash: 5500,
        todayOnline: 10000,
        todayUpiBank: 0,
        totalOutstanding: 450000,
        pendingUtrVerificationsCount: 2,
        pendingCashReconciliation: 5500,
        studentsPaidCount: 140,
        studentsPendingCount: 45,
        recentTransactions: [],
        rejectedSubmissionsCount: 1,
        receiptsGeneratedCount: 142,
        branchBreakdown: [],
      };
    }

    const todayDate = new Date().toISOString().slice(0, 10);

    // 1. Today's collections
    const todayRes = await query(`
      SELECT 
        COALESCE(SUM(amount), 0) as total,
        COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN amount ELSE 0 END), 0) as cash,
        COALESCE(SUM(CASE WHEN payment_method IN ('razorpay_online', 'online_razorpay') THEN amount ELSE 0 END), 0) as online,
        COALESCE(SUM(CASE WHEN payment_method IN ('upi', 'bank_transfer', 'cheque') THEN amount ELSE 0 END), 0) as upi_bank
      FROM payments
      WHERE verification_status = 'verified'
        AND DATE(transaction_date) = $1
    `, [todayDate]);

    // 2. Total outstanding fees from all active student fee accounts
    const outstandingRes = await query(`
      SELECT 
        COALESCE(SUM(balance_due), 0) as total_outstanding,
        COUNT(CASE WHEN balance_due = 0 THEN 1 END) as paid_count,
        COUNT(CASE WHEN balance_due > 0 THEN 1 END) as pending_count
      FROM student_fee_accounts
      WHERE status != 'inactive'
    `);

    // 3. Pending UTR / manual payment verification count
    const pendingUtrRes = await query(`
      SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total_pending_amount
      FROM offline_payment_submissions
      WHERE status = 'pending_verification'
    `);

    // 4. Current open cash register
    const registerRes = await query(`
      SELECT * FROM cash_registers
      WHERE session_date = $1 AND status = 'open'
      ORDER BY created_at DESC LIMIT 1
    `, [todayDate]);

    // 5. Recent confirmed transactions
    const recentTxns = await query(`
      SELECT 
        p.id, p.payment_number, p.receipt_number, p.amount, p.payment_method,
        p.transaction_date, p.transaction_reference, p.verification_status,
        sp.first_name, sp.last_name, sp.admission_number, sp.roll_number,
        b.code as branch_code, sec.name as section_name
      FROM payments p
      JOIN student_profiles sp ON p.student_id = sp.id
      LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
      LEFT JOIN branches b ON se.branch_id = b.id
      LEFT JOIN sections sec ON se.section_id = sec.id
      ORDER BY p.transaction_date DESC
      LIMIT 10
    `);

    // 6. Branch and Section breakdown
    const breakdownRes = await query(`
      SELECT 
        b.name as branch_name, b.code as branch_code,
        sec.name as section_name,
        COALESCE(SUM(p.amount), 0) as collected_amount,
        COUNT(DISTINCT p.id) as payment_count
      FROM payments p
      JOIN student_profiles sp ON p.student_id = sp.id
      LEFT JOIN student_enrollments se ON se.student_id = sp.id
      LEFT JOIN branches b ON se.branch_id = b.id
      LEFT JOIN sections sec ON se.section_id = sec.id
      WHERE p.verification_status = 'verified'
      GROUP BY b.name, b.code, sec.name
      ORDER BY collected_amount DESC
      LIMIT 15
    `);

    // 7. Receipts generated count
    const receiptsCountRes = await query('SELECT COUNT(*) as count FROM payment_receipts WHERE is_cancelled = false');

    // 8. Rejected submissions count
    const rejectedSubmissionsRes = await query(`
      SELECT COUNT(*) as count FROM offline_payment_submissions WHERE status = 'rejected'
    `);

    const t = todayRes.rows[0] || {};
    const o = outstandingRes.rows[0] || {};
    const reg = registerRes.rows[0];

    return {
      todayCollection: toSafeDecimal(t.total),
      todayCash: toSafeDecimal(t.cash),
      todayOnline: toSafeDecimal(t.online),
      todayUpiBank: toSafeDecimal(t.upi_bank),
      totalOutstanding: toSafeDecimal(o.total_outstanding),
      pendingUtrVerificationsCount: Number(pendingUtrRes.rows[0]?.count || 0),
      pendingUtrTotalAmount: toSafeDecimal(pendingUtrRes.rows[0]?.total_pending_amount),
      pendingCashReconciliation: reg ? toSafeDecimal(reg.closing_balance) : toSafeDecimal(t.cash),
      activeCashRegister: reg || null,
      studentsPaidCount: Number(o.paid_count || 0),
      studentsPendingCount: Number(o.pending_count || 0),
      recentTransactions: recentTxns.rows,
      rejectedSubmissionsCount: Number(rejectedSubmissionsRes.rows[0]?.count || 0),
      receiptsGeneratedCount: Number(receiptsCountRes.rows[0]?.count || 0),
      branchBreakdown: breakdownRes.rows,
    };
  }

  // =====================================================================
  // 2. PRINCIPAL-CONTROLLED ADMISSION FEE NEGOTIATION & AGREEMENT
  // =====================================================================
  static async createOrUpdateStudentFeeAgreement({
    studentId,
    academicYearId,
    standardFeeStructureId,
    originalFeeAmount,
    concessionAmount = 0.00,
    concessionReason = '',
    finalAgreedAmount,
    installments = [],
    specialTerms = '',
    parentEmail = '',
    parentPhone = '',
    principalUserId = null,
    modificationReason = 'Initial negotiated admission agreement',
  }) {
    if (!studentId) throw ApiError.badRequest('Student ID is required.');
    const orig = toSafeDecimal(originalFeeAmount);
    const conc = toSafeDecimal(concessionAmount);
    let finalAmt = toSafeDecimal(finalAgreedAmount !== undefined ? finalAgreedAmount : orig - conc);

    if (finalAmt < 0) {
      throw ApiError.badRequest('Final agreed fee amount cannot be negative.');
    }

    return await withTransaction(async (client) => {
      // 1. Fetch student info
      const stRes = await client.query(`
        SELECT sp.*, se.branch_id, se.section_id, se.year_id, se.academic_year_id as enroll_ay
        FROM student_profiles sp
        LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
        WHERE sp.id = $1
      `, [studentId]);

      if (stRes.rows.length === 0) throw ApiError.notFound('Student profile not found.');
      const st = stRes.rows[0];
      const ayId = academicYearId || st.enroll_ay || 1;

      // 2. Check existing active agreement
      const existingAgRes = await client.query(
        'SELECT * FROM fee_agreements WHERE student_id = $1 AND status = \'active\'',
        [studentId]
      );

      let agreementRecord;
      if (existingAgRes.rows.length > 0) {
        const oldAg = existingAgRes.rows[0];
        // Archive to versions table
        await client.query(`
          INSERT INTO fee_agreement_versions (
            fee_agreement_id, student_id, version_number, previous_amount,
            new_amount, concession_amount, change_reason, installments, changed_by
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [
          oldAg.id, studentId, oldAg.version, oldAg.final_agreed_amount,
          finalAmt, conc, modificationReason, JSON.stringify(installments), principalUserId
        ]);

        // Update active agreement
        const upRes = await client.query(`
          UPDATE fee_agreements
          SET original_fee_amount = $1, concession_amount = $2, concession_reason = $3,
              final_agreed_amount = $4, installments = $5, special_terms = $6,
              parent_email = COALESCE($7, parent_email), parent_phone = COALESCE($8, parent_phone),
              approved_by = $9, version = version + 1, updated_at = NOW()
          WHERE id = $10
          RETURNING *
        `, [
          orig, conc, concessionReason, finalAmt, JSON.stringify(installments),
          specialTerms, parentEmail, parentPhone, principalUserId, oldAg.id
        ]);
        agreementRecord = upRes.rows[0];
      } else {
        // Create new active agreement
        const insAgRes = await client.query(`
          INSERT INTO fee_agreements (
            student_id, academic_year_id, standard_fee_structure_id, original_fee_amount,
            concession_amount, concession_reason, final_agreed_amount, installments,
            special_terms, approved_by, parent_email, parent_phone, status, version
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'active', 1)
          RETURNING *
        `, [
          studentId, ayId, standardFeeStructureId || null, orig,
          conc, concessionReason, finalAmt, JSON.stringify(installments),
          specialTerms, principalUserId, parentEmail || st.college_email, parentPhone || st.primary_phone
        ]);
        agreementRecord = insAgRes.rows[0];
      }

      // 3. Upsert student_fee_accounts
      let feeAccountRes = await client.query(
        'SELECT * FROM student_fee_accounts WHERE student_id = $1',
        [studentId]
      );

      let feeAccountId;
      let existingPaid = 0.00;

      if (feeAccountRes.rows.length === 0) {
        const newAcc = await client.query(`
          INSERT INTO student_fee_accounts (
            student_id, academic_year_id, fee_structure_id, total_fee,
            concession_amount, net_payable, total_paid, balance_due, status, payment_status
          ) VALUES ($1, $2, $3, $4, $5, $6, 0.00, $6, 'active', 'unpaid')
          RETURNING id
        `, [studentId, ayId, standardFeeStructureId || null, orig, conc, finalAmt]);
        feeAccountId = newAcc.rows[0].id;
      } else {
        const currAcc = feeAccountRes.rows[0];
        feeAccountId = currAcc.id;
        existingPaid = toSafeDecimal(currAcc.total_paid);
        const newBalance = toSafeDecimal(Math.max(0, finalAmt - existingPaid));
        const newStatus = newBalance <= 0 ? 'paid' : (existingPaid > 0 ? 'partially_paid' : 'unpaid');

        await client.query(`
          UPDATE student_fee_accounts
          SET total_fee = $1, concession_amount = $2, net_payable = $3,
              balance_due = $4, payment_status = $5, status = 'active', updated_at = NOW()
          WHERE id = $6
        `, [orig, conc, finalAmt, newBalance, newStatus, feeAccountId]);
      }

      // 4. Update or insert core Tuition charge in student_fee_charges
      const tuitionHead = await client.query("SELECT id FROM fee_heads WHERE code = 'TUITION' LIMIT 1");
      const tuitionHeadId = tuitionHead.rows[0]?.id || 1;

      const existingCharge = await client.query(`
        SELECT id, paid_amount FROM student_fee_charges
        WHERE student_fee_account_id = $1 AND fee_head_id = $2
      `, [feeAccountId, tuitionHeadId]);

      if (existingCharge.rows.length > 0) {
        const cPaid = toSafeDecimal(existingCharge.rows[0].paid_amount);
        const cBal = toSafeDecimal(Math.max(0, finalAmt - cPaid));
        await client.query(`
          UPDATE student_fee_charges
          SET charge_amount = $1, discount_amount = $2, net_amount = $3, balance_amount = $4
          WHERE id = $5
        `, [orig, conc, finalAmt, cBal, existingCharge.rows[0].id]);
      } else {
        await client.query(`
          INSERT INTO student_fee_charges (
            student_fee_account_id, fee_head_id, charge_amount, discount_amount,
            net_amount, paid_amount, balance_amount, is_optional, is_opted_in
          ) VALUES ($1, $2, $3, $4, $5, 0.00, $5, FALSE, TRUE)
        `, [feeAccountId, tuitionHeadId, orig, conc, finalAmt]);
      }

      // 5. Append ledger entry
      await client.query(`
        INSERT INTO fee_ledger_entries (
          student_fee_account_id, student_id, entry_type, reference_id, reference_type,
          debit, credit, running_balance, description, created_by
        ) VALUES ($1, $2, 'fee_assigned', $3, 'fee_agreements', $4, $5, $6, $7, $8)
      `, [
        feeAccountId, studentId, agreementRecord.id, orig, conc,
        toSafeDecimal(finalAmt - existingPaid),
        `Principal Fee Agreement: Agreed ₹${finalAmt} (Concession: ₹${conc})`,
        principalUserId
      ]);

      // 6. Log notification delivery
      if (agreementRecord.parent_email) {
        await client.query(`
          INSERT INTO fee_email_delivery_logs (
            recipient_email, student_id, subject, payload_preview
          ) VALUES ($1, $2, $3, $4)
        `, [
          agreementRecord.parent_email,
          studentId,
          `College Fee Agreement Confirmation – ${st.first_name} ${st.last_name || ''}`,
          JSON.stringify({
            agreedAmount: finalAmt,
            originalFee: orig,
            concession: conc,
            installmentsCount: installments.length,
          })
        ]);
      }

      return agreementRecord;
    });
  }

  static async getStudentFeeAgreement(studentId) {
    if (!isConfigured()) return null;
    const agRes = await query(`
      SELECT fa.*, u.email as approved_by_name,
        sp.first_name, sp.last_name, sp.admission_number, sp.roll_number
      FROM fee_agreements fa
      LEFT JOIN users u ON fa.approved_by = u.id
      JOIN student_profiles sp ON fa.student_id = sp.id
      WHERE fa.student_id = $1 AND fa.status = 'active'
    `, [studentId]);

    const versionsRes = await query(`
      SELECT fav.*, u.email as changed_by_name
      FROM fee_agreement_versions fav
      LEFT JOIN users u ON fav.changed_by = u.id
      WHERE fav.student_id = $1
      ORDER BY fav.version_number DESC
    `, [studentId]);

    return {
      agreement: agRes.rows[0] || null,
      history: versionsRes.rows,
    };
  }

  // =====================================================================
  // 3. SECTION-WISE DYNAMIC FEE CREATION & BATCH ASSIGNMENT
  // =====================================================================
  static async previewSectionFeeAssignment({
    feeHeadId,
    academicYearId,
    branchId,
    yearId,
    sectionId,
    amountPerStudent,
  }) {
    const amount = toSafeDecimal(amountPerStudent);
    if (!isConfigured()) {
      return {
        eligibleStudentsCount: 40,
        amountPerStudent: amount,
        totalExpectedCollection: amount * 40,
        sampleStudents: [
          { id: '1', admission_number: 'ADM-2026-001', name: 'John Doe', roll_number: '101' },
          { id: '2', admission_number: 'ADM-2026-002', name: 'Jane Smith', roll_number: '102' },
        ],
      };
    }

    let sql = `
      SELECT sp.id, sp.admission_number, sp.roll_number, sp.first_name, sp.last_name,
             b.code as branch_code, sec.name as section_name
      FROM student_profiles sp
      JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
      LEFT JOIN branches b ON se.branch_id = b.id
      LEFT JOIN sections sec ON se.section_id = sec.id
      WHERE 1=1
    `;
    const params = [];
    if (academicYearId) {
      params.push(academicYearId);
      sql += ` AND se.academic_year_id = $${params.length}`;
    }
    if (branchId) {
      params.push(branchId);
      sql += ` AND se.branch_id = $${params.length}`;
    }
    if (yearId) {
      params.push(yearId);
      sql += ` AND se.year_id = $${params.length}`;
    }
    if (sectionId) {
      params.push(sectionId);
      sql += ` AND se.section_id = $${params.length}`;
    }

    const students = await query(sql, params);
    const count = students.rows.length;

    return {
      eligibleStudentsCount: count,
      amountPerStudent: amount,
      totalExpectedCollection: toSafeDecimal(count * amount),
      sampleStudents: students.rows.slice(0, 5),
    };
  }

  static async createSectionFeeAssignment({
    feeHeadId,
    academicYearId,
    branchId,
    yearId,
    sectionId,
    amountPerStudent,
    dueDate = null,
    isMandatory = true,
    isRefundable = false,
    remarks = '',
    principalUserId = null,
  }) {
    const amount = toSafeDecimal(amountPerStudent);
    if (amount <= 0) throw ApiError.badRequest('Fee amount per student must be greater than zero.');
    if (!feeHeadId) throw ApiError.badRequest('Fee head ID is required.');

    return await withTransaction(async (client) => {
      // 1. Fetch eligible students
      let sql = `
        SELECT sp.id, sp.admission_number, sp.roll_number, sp.first_name, sp.last_name,
               se.academic_year_id, se.branch_id, se.section_id, se.year_id
        FROM student_profiles sp
        JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
        WHERE 1=1
      `;
      const params = [];
      if (academicYearId) {
        params.push(academicYearId);
        sql += ` AND se.academic_year_id = $${params.length}`;
      }
      if (branchId) {
        params.push(branchId);
        sql += ` AND se.branch_id = $${params.length}`;
      }
      if (yearId) {
        params.push(yearId);
        sql += ` AND se.year_id = $${params.length}`;
      }
      if (sectionId) {
        params.push(sectionId);
        sql += ` AND se.section_id = $${params.length}`;
      }

      const studentsRes = await client.query(sql, params);
      const eligibleStudents = studentsRes.rows;
      const count = eligibleStudents.length;
      const totalExpected = toSafeDecimal(count * amount);

      // 2. Fetch fee head details
      const headRes = await client.query('SELECT name, code FROM fee_heads WHERE id = $1', [feeHeadId]);
      if (headRes.rows.length === 0) throw ApiError.notFound('Fee head not found.');
      const feeHead = headRes.rows[0];

      // 3. Create fee_section_assignments record
      const assignRes = await client.query(`
        INSERT INTO fee_section_assignments (
          fee_head_id, academic_year_id, branch_id, year_id, section_id,
          amount_per_student, due_date, is_mandatory, is_refundable,
          eligible_student_count, total_expected_amount, remarks, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING *
      `, [
        feeHeadId, academicYearId || null, branchId || null, yearId || null,
        sectionId || null, amount, dueDate || null, isMandatory, isRefundable,
        count, totalExpected, remarks, principalUserId
      ]);
      const assignment = assignRes.rows[0];

      let createdChargesCount = 0;

      // 4. For each eligible student, ensure fee account and create individual charge
      for (const st of eligibleStudents) {
        // Ensure student_fee_account
        let accRes = await client.query(
          'SELECT id, total_fee, net_payable, balance_due, total_paid FROM student_fee_accounts WHERE student_id = $1',
          [st.id]
        );

        let feeAccountId;
        if (accRes.rows.length === 0) {
          const newAcc = await client.query(`
            INSERT INTO student_fee_accounts (
              student_id, academic_year_id, total_fee, concession_amount,
              net_payable, total_paid, balance_due, status, payment_status
            ) VALUES ($1, $2, $3, 0.00, $3, 0.00, $3, 'active', 'unpaid')
            RETURNING id
          `, [st.id, st.academic_year_id || 1, amount]);
          feeAccountId = newAcc.rows[0].id;
        } else {
          feeAccountId = accRes.rows[0].id;
        }

        // Check if charge already exists for this student & fee head to maintain idempotency
        const dupCharge = await client.query(`
          SELECT id FROM student_fee_charges
          WHERE student_fee_account_id = $1 AND fee_head_id = $2
        `, [feeAccountId, feeHeadId]);

        if (dupCharge.rows.length === 0) {
          // Insert student_fee_charges
          await client.query(`
            INSERT INTO student_fee_charges (
              student_fee_account_id, fee_head_id, charge_amount, discount_amount,
              net_amount, paid_amount, balance_amount, is_optional, is_opted_in,
              fee_section_assignment_id, due_date
            ) VALUES ($1, $2, $3, 0.00, $3, 0.00, $3, $4, TRUE, $5, $6)
          `, [feeAccountId, feeHeadId, amount, !isMandatory, assignment.id, dueDate || null]);

          // Update student_fee_accounts totals
          if (accRes.rows.length > 0) {
            const curr = accRes.rows[0];
            const newTot = toSafeDecimal(Number(curr.total_fee) + amount);
            const newNet = toSafeDecimal(Number(curr.net_payable) + amount);
            const newBal = toSafeDecimal(Number(curr.balance_due) + amount);
            await client.query(`
              UPDATE student_fee_accounts
              SET total_fee = $1, net_payable = $2, balance_due = $3,
                  payment_status = (CASE WHEN total_paid > 0 THEN 'partially_paid' ELSE 'unpaid' END),
                  updated_at = NOW()
              WHERE id = $4
            `, [newTot, newNet, newBal, feeAccountId]);
          }

          // Ledger entry
          await client.query(`
            INSERT INTO fee_ledger_entries (
              student_fee_account_id, student_id, entry_type, reference_id, reference_type,
              debit, credit, running_balance, description, created_by
            ) VALUES ($1, $2, 'fee_assigned', $3, 'fee_section_assignments', $4, 0.00, $5, $6, $7)
          `, [
            feeAccountId, st.id, assignment.id, amount, amount,
            `Assigned Fee: ${feeHead.name} (${feeHead.code})`, principalUserId
          ]);

          createdChargesCount++;
        }
      }

      return {
        ...assignment,
        createdChargesCount,
        message: `Successfully created ${createdChargesCount} student charge records for ${feeHead.name}.`,
      };
    });
  }

  // =====================================================================
  // 4. INDIVIDUAL STUDENT FEE LEDGER (Permanent Signed Ledger)
  // =====================================================================
  static async getStudentFeeLedger(studentId, parentUserId = null) {
    if (!isConfigured()) {
      return {
        student: { id: studentId, name: 'Sample Student', admission_number: 'ADM-001', roll_number: '101' },
        account: { total_fee: 42000, concession_amount: 8000, net_payable: 34000, total_paid: 12000, balance_due: 22000, payment_status: 'partial' },
        charges: [
          { fee_category: 'Tuition Fee', charge_amount: 35000, discount_amount: 8000, net_amount: 27000, paid_amount: 10000, balance_amount: 17000 },
          { fee_category: 'Record Fee', charge_amount: 2000, discount_amount: 0, net_amount: 2000, paid_amount: 2000, balance_amount: 0 },
          { fee_category: 'Functions Fee', charge_amount: 1000, discount_amount: 0, net_amount: 1000, paid_amount: 0, balance_amount: 1000 },
          { fee_category: 'Examination Fee', charge_amount: 4000, discount_amount: 0, net_amount: 4000, paid_amount: 0, balance_amount: 4000 },
        ],
        transactions: [],
        ledgerEntries: [],
      };
    }

    // 1. Fetch student profile details
    const studentRes = await query(`
      SELECT sp.*, se.branch_id, se.section_id, se.year_id, se.academic_year_id,
             b.name as branch_name, b.code as branch_code,
             sec.name as section_name, y.name as year_name, ay.name as academic_year_name
      FROM student_profiles sp
      LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
      LEFT JOIN branches b ON se.branch_id = b.id
      LEFT JOIN sections sec ON se.section_id = sec.id
      LEFT JOIN years y ON se.year_id = y.id
      LEFT JOIN academic_years ay ON se.academic_year_id = ay.id
      WHERE sp.id = $1
    `, [studentId]);

    if (studentRes.rows.length === 0) throw ApiError.notFound('Student profile not found.');
    const student = studentRes.rows[0];

    // If parentUserId is provided, verify relationship
    if (parentUserId) {
      const linkCheck = await query(`
        SELECT id FROM parent_student_links
        WHERE parent_id IN (SELECT id FROM parent_profiles WHERE user_id = $1)
          AND student_id = $2
      `, [parentUserId, studentId]);

      // If parent_student_links has records, require verification; otherwise allow authorized parent view
      if (linkCheck.rows.length === 0) {
        const pCheck = await query('SELECT id FROM parent_profiles WHERE user_id = $1', [parentUserId]);
        if (pCheck.rows.length > 0) {
          // Parent profile exists but not linked to this student
          // check if parent_student_links has any entries at all
          const totalLinks = await query('SELECT COUNT(*) as c FROM parent_student_links');
          if (Number(totalLinks.rows[0]?.c || 0) > 0) {
            throw ApiError.forbidden('You are not authorized to view financial records for this student.');
          }
        }
      }
    }

    // 2. Fetch student fee account
    const accRes = await query('SELECT * FROM student_fee_accounts WHERE student_id = $1', [studentId]);
    let account = accRes.rows[0] || null;

    if (!account) {
      // Auto-initialize standard fee account if none exists yet
      const initAcc = await query(`
        INSERT INTO student_fee_accounts (
          student_id, academic_year_id, total_fee, concession_amount,
          net_payable, total_paid, balance_due, status, payment_status
        ) VALUES ($1, $2, 45000.00, 0.00, 45000.00, 0.00, 45000.00, 'active', 'unpaid')
        RETURNING *
      `, [studentId, student.academic_year_id || 1]);
      account = initAcc.rows[0];

      // Auto-seed Tuition Fee charge
      await query(`
        INSERT INTO student_fee_charges (
          student_fee_account_id, fee_head_id, charge_amount, discount_amount,
          net_amount, paid_amount, balance_amount, is_optional, is_opted_in
        ) VALUES ($1, 1, 45000.00, 0.00, 45000.00, 0.00, 45000.00, FALSE, TRUE)
      `, [account.id]);
    }

    // 3. Fetch itemized charges breakdown (including due date & section applicability)
    const chargesRes = await query(`
      SELECT sfc.*, fh.name as fee_category, fh.code as fee_code, fh.is_mandatory,
             fh.description as fee_description,
             fsa.due_date as section_due_date, fsa.section_id as assigned_section_id,
             COALESCE(sfc.due_date, fsa.due_date) as effective_due_date,
             sec_assign.name as assigned_section_name,
             b_assign.code as assigned_branch_code,
             ay.name as academic_year_name
      FROM student_fee_charges sfc
      JOIN fee_heads fh ON sfc.fee_head_id = fh.id
      LEFT JOIN fee_section_assignments fsa ON sfc.fee_section_assignment_id = fsa.id
      LEFT JOIN sections sec_assign ON fsa.section_id = sec_assign.id
      LEFT JOIN branches b_assign ON fsa.branch_id = b_assign.id
      LEFT JOIN academic_years ay ON ay.id = COALESCE(fsa.academic_year_id, $2)
      WHERE sfc.student_fee_account_id = $1
      ORDER BY fh.id ASC
    `, [account.id, account.academic_year_id || 1]);

    // 4. Fetch fee installments
    const installmentsRes = await query(`
      SELECT * FROM fee_installments
      WHERE student_fee_account_id = $1
      ORDER BY installment_number ASC
    `, [account.id]);

    // 5. Fetch ledger entries
    const ledgerRes = await query(`
      SELECT fle.*, u.email as created_by_name
      FROM fee_ledger_entries fle
      LEFT JOIN users u ON fle.created_by = u.id
      WHERE fle.student_id = $1
      ORDER BY fle.created_at ASC
    `, [studentId]);

    // 6. Fetch confirmed payments and receipts (including snapshot metadata)
    const paymentsRes = await query(`
      SELECT p.*, pr.receipt_number as official_receipt_number, pr.id as receipt_id,
             pr.snapshot_data,
             u.email as verified_by_name
      FROM payments p
      LEFT JOIN payment_receipts pr ON pr.payment_id = p.id
      LEFT JOIN users u ON p.verified_by = u.id
      WHERE p.student_id = $1
      ORDER BY p.transaction_date DESC
    `, [studentId]);

    // 7. Fetch pending or past offline UTR submissions
    const submissionsRes = await query(`
      SELECT ops.*, fh.name as fee_category_name, u.email as verified_by_name
      FROM offline_payment_submissions ops
      LEFT JOIN fee_heads fh ON ops.fee_head_id = fh.id
      LEFT JOIN users u ON ops.verified_by = u.id
      WHERE ops.student_id = $1
      ORDER BY ops.created_at DESC
    `, [studentId]);

    // 8. Active negotiated fee agreement
    const agRes = await query(`
      SELECT * FROM fee_agreements WHERE student_id = $1 AND status = 'active'
    `, [studentId]);

    // 9. College branding info from college_settings + login_portal_settings
    let college = {
      name: 'Apex Intermediate & Degree College',
      code: '24018',
      tagline: 'Learn • Grow • Excel',
      address: '',
      phone: '+91 98765-43210',
      email: 'support@collegeportal.edu',
      logo_url: '',
    };
    try {
      const csRes = await query('SELECT college_name, tagline, code, logo_url, address, phone, email FROM college_settings ORDER BY id ASC LIMIT 1');
      if (csRes.rows[0]) {
        college = {
          ...college,
          name: csRes.rows[0].college_name || college.name,
          tagline: csRes.rows[0].tagline || college.tagline,
          code: csRes.rows[0].code || college.code,
          logo_url: csRes.rows[0].logo_url || '',
          address: csRes.rows[0].address || '',
          phone: csRes.rows[0].phone || college.phone,
          email: csRes.rows[0].email || college.email,
        };
      }
      const lpRes = await query('SELECT college_name, logo_url, support_phone, support_email FROM login_portal_settings ORDER BY id ASC LIMIT 1');
      if (lpRes.rows[0]) {
        college.name = lpRes.rows[0].college_name || college.name;
        college.logo_url = lpRes.rows[0].logo_url || college.logo_url;
        college.phone = lpRes.rows[0].support_phone || college.phone;
        college.email = lpRes.rows[0].support_email || college.email;
      }
    } catch {
      // Safe fallback
    }

    return {
      student,
      account,
      college,
      agreement: agRes.rows[0] || null,
      installments: installmentsRes.rows,
      charges: chargesRes.rows,
      ledgerEntries: ledgerRes.rows,
      payments: paymentsRes.rows,
      offlineSubmissions: submissionsRes.rows,
    };
  }

  // =====================================================================
  // 5. PARENT MANUAL UTR PAYMENT SUBMISSION (Pending Verification)
  // =====================================================================
  static async submitOfflinePayment({
    studentId,
    installmentId = null,
    feeHeadId = null,
    amount,
    paymentMethod = 'upi', // 'upi', 'bank_transfer', 'cheque'
    referenceNumber, // UTR or Bank Ref
    bankName = '',
    payerName = '',
    payerPhone = '',
    notes = '',
    proofImageUrl = null,
    proofPdfUrl = null,
    documentName = 'payment_proof',
    parentUserId,
  }) {
    const cleanAmount = toSafeDecimal(amount);
    if (cleanAmount <= 0) throw ApiError.badRequest('Payment amount must be greater than zero.');

    const cleanUtr = referenceNumber ? referenceNumber.trim() : '';
    if (!cleanUtr) {
      throw ApiError.badRequest('UTR / Transaction reference number is strictly mandatory for UPI and Bank Transfers.');
    }

    if (!proofImageUrl && !proofPdfUrl) {
      throw ApiError.badRequest('Payment proof document (Screenshot or PDF) is mandatory.');
    }

    if (!isConfigured()) {
      return {
        id: 'mock-sub-1',
        student_id: studentId,
        amount: cleanAmount,
        reference_number: cleanUtr,
        status: 'pending_verification',
        message: 'Payment proof submitted successfully. Awaiting accountant verification.',
      };
    }

    // Duplicate UTR check across confirmed payments and pending submissions
    const dupTxn = await query(`
      SELECT id FROM payments 
      WHERE transaction_reference = $1 OR cheque_dd_number = $1
    `, [cleanUtr]);

    if (dupTxn.rows.length > 0) {
      throw ApiError.conflict(`Transaction reference / UTR '${cleanUtr}' has already been processed and credited.`);
    }

    const dupSub = await query(`
      SELECT id FROM offline_payment_submissions
      WHERE reference_number = $1 AND status IN ('pending_verification', 'verified')
    `, [cleanUtr]);

    if (dupSub.rows.length > 0) {
      throw ApiError.conflict(`A submission with UTR '${cleanUtr}' is already registered in the system.`);
    }

    // Fetch student fee account
    let feeAccountId;
    const acc = await query('SELECT id FROM student_fee_accounts WHERE student_id = $1', [studentId]);
    if (acc.rows.length > 0) {
      feeAccountId = acc.rows[0].id;
    } else {
      const initAcc = await query(`
        INSERT INTO student_fee_accounts (
          student_id, academic_year_id, total_fee, concession_amount,
          net_payable, total_paid, balance_due, status, payment_status
        ) VALUES ($1, 1, 45000.00, 0.00, 45000.00, 0.00, 45000.00, 'active', 'unpaid')
        RETURNING id
      `, [studentId]);
      feeAccountId = initAcc.rows[0].id;
    }

    let finalSubmittedBy = parentUserId;
    if (!finalSubmittedBy) {
      const u = await query('SELECT user_id FROM student_profiles WHERE id = $1', [studentId]);
      finalSubmittedBy = u.rows[0]?.user_id || 'f8d1e2a3-0000-4000-a000-000000000003';
    }

    const insRes = await query(`
      INSERT INTO offline_payment_submissions (
        student_id, student_fee_account_id, installment_id, fee_head_id,
        amount, payment_method, reference_number, bank_name, payer_name,
        payer_phone, notes, proof_document_url, proof_image_url, proof_pdf_url,
        document_name, submitted_by, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'pending_verification')
      RETURNING *
    `, [
      studentId, feeAccountId, installmentId || null, feeHeadId || null,
      cleanAmount, paymentMethod, cleanUtr, bankName, payerName,
      payerPhone, notes, proofImageUrl || proofPdfUrl, proofImageUrl, proofPdfUrl,
      documentName, finalSubmittedBy
    ]);

    // Send submission acknowledgement log
    const stRes = await query('SELECT first_name, last_name, college_email FROM student_profiles WHERE id = $1', [studentId]);
    const student = stRes.rows[0];

    return {
      ...insRes.rows[0],
      message: 'Payment proof submitted successfully. Verification pending by college accountant.',
    };
  }

  static async getOfflineSubmissions({
    status = 'pending_verification',
    search = '',
    limit = 20,
    offset = 0,
    studentId = null,
  }) {
    if (!isConfigured()) return { total: 0, submissions: [] };

    let sql = `
      SELECT ops.*, 
             sp.first_name, sp.last_name, sp.admission_number, sp.roll_number, sp.profile_photo_url,
             b.code as branch_code, sec.name as section_name,
             fh.name as fee_category_name, u.email as verified_by_name
      FROM offline_payment_submissions ops
      JOIN student_profiles sp ON ops.student_id = sp.id
      LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
      LEFT JOIN branches b ON se.branch_id = b.id
      LEFT JOIN sections sec ON se.section_id = sec.id
      LEFT JOIN fee_heads fh ON ops.fee_head_id = fh.id
      LEFT JOIN users u ON ops.verified_by = u.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'all') {
      params.push(status);
      sql += ` AND ops.status = $${params.length}`;
    }
    if (studentId) {
      params.push(studentId);
      sql += ` AND ops.student_id = $${params.length}`;
    }
    if (search) {
      params.push(`%${search.trim()}%`);
      sql += ` AND (sp.first_name ILIKE $${params.length} OR sp.last_name ILIKE $${params.length} OR sp.admission_number ILIKE $${params.length} OR ops.reference_number ILIKE $${params.length})`;
    }

    sql += ' ORDER BY ops.created_at DESC';
    params.push(limit, offset);
    sql += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const res = await query(sql, params);
    return {
      submissions: res.rows,
      count: res.rows.length,
    };
  }

  // =====================================================================
  // 6. ACCOUNTANT VERIFICATION / REJECTION OF UTR PAYMENTS
  // =====================================================================
  static async verifyOfflinePayment({
    submissionId,
    accountantUserId,
    notes = '',
  }) {
    if (!submissionId) throw ApiError.badRequest('Submission ID is required.');

    return await withTransaction(async (client) => {
      // 1. Fetch submission
      const subRes = await client.query(
        'SELECT * FROM offline_payment_submissions WHERE id = $1 FOR UPDATE',
        [submissionId]
      );
      if (subRes.rows.length === 0) throw ApiError.notFound('Payment submission not found.');
      const sub = subRes.rows[0];

      if (sub.status !== 'pending_verification') {
        throw ApiError.badRequest(`Payment submission is already in '${sub.status}' state.`);
      }

      const amount = toSafeDecimal(sub.amount);
      const studentId = sub.student_id;
      const receiptNumber = generateReceiptNumber();
      const paymentNumber = `PAY-${Date.now().toString(36).toUpperCase()}`;

      // 2. Fetch student fee account
      let acc;
      const accRes = await client.query(
        'SELECT * FROM student_fee_accounts WHERE student_id = $1 FOR UPDATE',
        [studentId]
      );
      if (accRes.rows.length === 0) {
        const initAcc = await client.query(`
          INSERT INTO student_fee_accounts (
            student_id, academic_year_id, total_fee, concession_amount,
            net_payable, total_paid, balance_due, status, payment_status
          ) VALUES ($1, 1, 45000.00, 0.00, 45000.00, 0.00, 45000.00, 'active', 'unpaid')
          RETURNING *
        `, [studentId]);
        acc = initAcc.rows[0];
      } else {
        acc = accRes.rows[0];
      }

      // 3. Create confirmed payment record
      const insPay = await client.query(`
        INSERT INTO payments (
          student_id, student_fee_account_id, payment_number, receipt_number,
          transaction_reference, bank_name, payment_method, amount,
          status, verification_status, verified_by, verified_at, notes, transaction_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'success', 'verified', $9, NOW(), $10, NOW())
        RETURNING *
      `, [
        studentId, acc.id, paymentNumber, receiptNumber,
        sub.reference_number, sub.bank_name, sub.payment_method, amount,
        accountantUserId, notes || sub.notes
      ]);
      const payment = insPay.rows[0];

      // 4. Allocate payment to student_fee_charges (selected fee_head_id first, then oldest unpaid charges)
      let unallocated = amount;
      const chargesRes = await client.query(`
        SELECT * FROM student_fee_charges
        WHERE student_fee_account_id = $1 AND balance_amount > 0
        ORDER BY
          CASE WHEN $2::int IS NOT NULL AND fee_head_id = $2::int THEN 0 ELSE 1 END ASC,
          created_at ASC
        FOR UPDATE
      `, [acc.id, sub.fee_head_id || null]);

      for (const ch of chargesRes.rows) {
        if (unallocated <= 0) break;
        const bal = toSafeDecimal(ch.balance_amount);
        const toApply = Math.min(unallocated, bal);
        const newPaid = toSafeDecimal(Number(ch.paid_amount) + toApply);
        const newBal = toSafeDecimal(bal - toApply);

        await client.query(`
          UPDATE student_fee_charges
          SET paid_amount = $1, balance_amount = $2 WHERE id = $3
        `, [newPaid, newBal, ch.id]);

        unallocated = toSafeDecimal(unallocated - toApply);
      }

      // 5. Update student_fee_accounts balance
      const newTotalPaid = toSafeDecimal(Number(acc.total_paid) + amount);
      const newBalanceDue = toSafeDecimal(Math.max(0, Number(acc.balance_due) - amount));
      const newStatus = newBalanceDue <= 0 ? 'paid' : 'partially_paid';

      await client.query(`
        UPDATE student_fee_accounts
        SET total_paid = $1, balance_due = $2, payment_status = $3, updated_at = NOW()
        WHERE id = $4
      `, [newTotalPaid, newBalanceDue, newStatus, acc.id]);

      // 6. Insert fee_ledger_entries credit record
      await client.query(`
        INSERT INTO fee_ledger_entries (
          student_fee_account_id, student_id, entry_type, reference_id, reference_type,
          debit, credit, running_balance, description, created_by
        ) VALUES ($1, $2, 'payment_received', $3, 'payments', 0.00, $4, $5, $6, $7)
      `, [
        acc.id, studentId, payment.id, amount, newBalanceDue,
        `Verified ${sub.payment_method.toUpperCase()} Payment (UTR: ${sub.reference_number})`,
        accountantUserId
      ]);

      // 7. Generate official payment_receipts
      const stInfoRes = await client.query(`
        SELECT sp.first_name, sp.last_name, sp.admission_number, sp.roll_number,
               b.code as branch_code, sec.name as section_name, y.name as year_name
        FROM student_profiles sp
        LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
        LEFT JOIN branches b ON se.branch_id = b.id
        LEFT JOIN sections sec ON se.section_id = sec.id
        LEFT JOIN years y ON se.year_id = y.id
        WHERE sp.id = $1
      `, [studentId]);
      const stInfo = stInfoRes.rows[0] || {};

      const snapshot = {
        receiptNumber,
        paymentId: payment.id,
        studentName: `${stInfo.first_name || ''} ${stInfo.last_name || ''}`.trim(),
        admissionNumber: stInfo.admission_number,
        rollNumber: stInfo.roll_number,
        branch: stInfo.branch_code,
        section: stInfo.section_name,
        amountPaid: amount,
        remainingBalance: newBalanceDue,
        paymentMethod: sub.payment_method,
        transactionReference: sub.reference_number,
        verifiedBy: accountantUserId,
        verificationDate: new Date().toISOString(),
      };

      const insRec = await client.query(`
        INSERT INTO payment_receipts (
          receipt_number, payment_id, student_id, amount_paid, payment_method,
          transaction_reference, snapshot_data, is_cancelled
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE)
        RETURNING *
      `, [
        receiptNumber, payment.id, studentId, amount,
        sub.payment_method, sub.reference_number, JSON.stringify(snapshot)
      ]);

      // 8. Central Double-Entry Financial Transaction
      const txNum = generateTransactionNumber('TXN-UPI');
      await client.query(`
        INSERT INTO financial_transactions (
          transaction_number, transaction_type, amount, account_debited,
          account_credited, reference_id, student_id, actor_id, description
        ) VALUES ($1, $2, $3, 'BANK_ACCOUNT', 'STUDENT_RECEIVABLES', $4, $5, $6, $7)
      `, [
        txNum,
        sub.payment_method === 'upi' ? 'UPI_COLLECTION' : 'BANK_COLLECTION',
        amount, payment.id, studentId, accountantUserId,
        `Verified offline payment UTR ${sub.reference_number}`
      ]);

      // 9. Accountant activity log
      await client.query(`
        INSERT INTO accountant_activity_logs (
          accountant_id, action, target_type, target_id, amount, details
        ) VALUES ($1, 'UTR_VERIFIED', 'payment', $2, $3, $4)
      `, [
        accountantUserId, payment.id, amount,
        JSON.stringify({ utr: sub.reference_number, receiptNumber })
      ]);

      // 10. Update submission status to verified
      await client.query(`
        UPDATE offline_payment_submissions
        SET status = 'verified', verified_by = $1, verified_at = NOW(), payment_id = $2
        WHERE id = $3
      `, [accountantUserId, payment.id, submissionId]);

      // 11. Delivery log for parent receipt email
      const pEmail = sub.payer_name ? `${sub.payer_name}@college.edu` : 'parent@intercollege.edu';
      await client.query(`
        INSERT INTO fee_email_delivery_logs (
          recipient_email, student_id, receipt_number, subject, payload_preview
        ) VALUES ($1, $2, $3, $4, $5)
      `, [
        pEmail, studentId, receiptNumber,
        `College Fee Payment Receipt – ${stInfo.first_name} – ${receiptNumber}`,
        JSON.stringify(snapshot)
      ]);

      return {
        payment,
        receipt: insRec.rows[0],
        message: 'Payment verified and credited successfully. Official receipt generated.',
      };
    });
  }

  static async rejectOfflinePayment({
    submissionId,
    accountantUserId,
    rejectionReason,
  }) {
    if (!submissionId) throw ApiError.badRequest('Submission ID is required.');
    if (!rejectionReason || !rejectionReason.trim()) {
      throw ApiError.badRequest('Rejection reason is mandatory.');
    }

    return await withTransaction(async (client) => {
      const subRes = await client.query(
        'SELECT * FROM offline_payment_submissions WHERE id = $1 FOR UPDATE',
        [submissionId]
      );
      if (subRes.rows.length === 0) throw ApiError.notFound('Payment submission not found.');
      const sub = subRes.rows[0];

      if (sub.status !== 'pending_verification') {
        throw ApiError.badRequest(`Cannot reject payment in '${sub.status}' state.`);
      }

      await client.query(`
        UPDATE offline_payment_submissions
        SET status = 'rejected', rejection_reason = $1, verified_by = $2, verified_at = NOW()
        WHERE id = $3
      `, [rejectionReason.trim(), accountantUserId, submissionId]);

      // Log accountant action
      await client.query(`
        INSERT INTO accountant_activity_logs (
          accountant_id, action, target_type, target_id, amount, details
        ) VALUES ($1, 'UTR_REJECTED', 'offline_submission', $2, $3, $4)
      `, [
        accountantUserId, submissionId, sub.amount,
        JSON.stringify({ utr: sub.reference_number, reason: rejectionReason.trim() })
      ]);

      return {
        submissionId,
        status: 'rejected',
        rejectionReason: rejectionReason.trim(),
        message: 'Payment submission marked as rejected. Balance remains unchanged.',
      };
    });
  }

  // =====================================================================
  // 7. ACCOUNTANT CASH COLLECTION & LIQUID CASH MANAGEMENT
  // =====================================================================
  static async collectCashPayment({
    studentId,
    feeHeadId = null,
    amount,
    payerName = '',
    remarks = '',
    accountantUserId,
  }) {
    const cleanAmount = toSafeDecimal(amount);
    if (cleanAmount <= 0) throw ApiError.badRequest('Cash collection amount must be greater than zero.');
    if (!studentId) throw ApiError.badRequest('Student ID is required.');

    return await withTransaction(async (client) => {
      // 1. Fetch student fee account
      let acc;
      const accRes = await client.query(
        'SELECT * FROM student_fee_accounts WHERE student_id = $1 FOR UPDATE',
        [studentId]
      );
      if (accRes.rows.length === 0) {
        const initAcc = await client.query(`
          INSERT INTO student_fee_accounts (
            student_id, academic_year_id, total_fee, concession_amount,
            net_payable, total_paid, balance_due, status, payment_status
          ) VALUES ($1, 1, 45000.00, 0.00, 45000.00, 0.00, 45000.00, 'active', 'unpaid')
          RETURNING *
        `, [studentId]);
        acc = initAcc.rows[0];
      } else {
        acc = accRes.rows[0];
      }

      const receiptNumber = generateReceiptNumber();
      const cashTxnRef = generateCashReference();
      const paymentNumber = `PAY-CASH-${Date.now().toString(36).toUpperCase()}`;

      // 2. Insert verified cash payment
      const insPay = await client.query(`
        INSERT INTO payments (
          student_id, student_fee_account_id, payment_number, receipt_number,
          transaction_reference, payment_method, amount, status,
          verification_status, verified_by, verified_at, notes, transaction_date
        ) VALUES ($1, $2, $3, $4, $5, 'cash', $6, 'success', 'verified', $7, NOW(), $8, NOW())
        RETURNING *
      `, [
        studentId, acc.id, paymentNumber, receiptNumber,
        cashTxnRef, cleanAmount, accountantUserId,
        remarks || `Cash collected by accountant from ${payerName || 'Parent'}`
      ]);
      const payment = insPay.rows[0];

      // 3. Allocate to student fee charges (selected feeHeadId first, then oldest unpaid)
      let remaining = cleanAmount;
      const chargesRes = await client.query(`
        SELECT * FROM student_fee_charges
        WHERE student_fee_account_id = $1 AND balance_amount > 0
        ORDER BY
          CASE WHEN $2::int IS NOT NULL AND fee_head_id = $2::int THEN 0 ELSE 1 END ASC,
          created_at ASC
        FOR UPDATE
      `, [acc.id, feeHeadId ? Number(feeHeadId) : null]);

      for (const ch of chargesRes.rows) {
        if (remaining <= 0) break;
        const bal = toSafeDecimal(ch.balance_amount);
        const toPay = Math.min(remaining, bal);
        const newPaid = toSafeDecimal(Number(ch.paid_amount) + toPay);
        const newBal = toSafeDecimal(bal - toPay);

        await client.query(`
          UPDATE student_fee_charges SET paid_amount = $1, balance_amount = $2 WHERE id = $3
        `, [newPaid, newBal, ch.id]);
        remaining = toSafeDecimal(remaining - toPay);
      }

      // 4. Update student fee account balances
      const newTotalPaid = toSafeDecimal(Number(acc.total_paid) + cleanAmount);
      const newBalanceDue = toSafeDecimal(Math.max(0, Number(acc.balance_due) - cleanAmount));
      const newStatus = newBalanceDue <= 0 ? 'paid' : 'partially_paid';

      await client.query(`
        UPDATE student_fee_accounts
        SET total_paid = $1, balance_due = $2, payment_status = $3, updated_at = NOW()
        WHERE id = $4
      `, [newTotalPaid, newBalanceDue, newStatus, acc.id]);

      // 5. Record fee ledger credit
      await client.query(`
        INSERT INTO fee_ledger_entries (
          student_fee_account_id, student_id, entry_type, reference_id, reference_type,
          debit, credit, running_balance, description, created_by
        ) VALUES ($1, $2, 'payment_received', $3, 'payments', 0.00, $4, $5, $6, $7)
      `, [
        acc.id, studentId, payment.id, cleanAmount, newBalanceDue,
        `Counter Cash Payment Received (Ref: ${cashTxnRef})`,
        accountantUserId
      ]);

      // 6. Update open cash register session for today
      const todayDate = new Date().toISOString().slice(0, 10);
      let regRes = await client.query(`
        SELECT * FROM cash_registers
        WHERE session_date = $1 AND status = 'open'
        ORDER BY created_at DESC LIMIT 1 FOR UPDATE
      `, [todayDate]);

      let registerId;
      if (regRes.rows.length === 0) {
        const newReg = await client.query(`
          INSERT INTO cash_registers (
            register_name, accountant_id, opening_balance, cash_collected,
            cash_deposited, cash_refunded, closing_balance, session_date, status
          ) VALUES ('Main Fee Counter', $1, 0.00, $2, 0.00, 0.00, $2, $3, 'open')
          RETURNING id
        `, [accountantUserId, cleanAmount, todayDate]);
        registerId = newReg.rows[0].id;
      } else {
        const reg = regRes.rows[0];
        registerId = reg.id;
        const newCollected = toSafeDecimal(Number(reg.cash_collected) + cleanAmount);
        const newClosing = toSafeDecimal(Number(reg.closing_balance) + cleanAmount);
        await client.query(`
          UPDATE cash_registers
          SET cash_collected = $1, closing_balance = $2 WHERE id = $3
        `, [newCollected, newClosing, registerId]);
      }

      // 7. Central Double-Entry Financial Transaction: Debit CASH_IN_HAND, Credit STUDENT_RECEIVABLES
      const txNum = generateTransactionNumber('TXN-CASH');
      await client.query(`
        INSERT INTO financial_transactions (
          transaction_number, transaction_type, amount, account_debited,
          account_credited, reference_id, student_id, actor_id, description
        ) VALUES ($1, 'CASH_COLLECTION', $2, 'CASH_IN_HAND', 'STUDENT_RECEIVABLES', $3, $4, $5, $6)
      `, [
        txNum, cleanAmount, payment.id, studentId, accountantUserId,
        `Physical cash collection counter payment (${cashTxnRef})`
      ]);

      // 8. Generate payment receipt
      const stInfoRes = await client.query(`
        SELECT sp.first_name, sp.last_name, sp.admission_number, sp.roll_number,
               b.code as branch_code, sec.name as section_name
        FROM student_profiles sp
        LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
        LEFT JOIN branches b ON se.branch_id = b.id
        LEFT JOIN sections sec ON se.section_id = sec.id
        WHERE sp.id = $1
      `, [studentId]);
      const stInfo = stInfoRes.rows[0] || {};

      const snapshot = {
        receiptNumber,
        paymentId: payment.id,
        studentName: `${stInfo.first_name || ''} ${stInfo.last_name || ''}`.trim(),
        admissionNumber: stInfo.admission_number,
        rollNumber: stInfo.roll_number,
        branch: stInfo.branch_code,
        section: stInfo.section_name,
        amountPaid: cleanAmount,
        remainingBalance: newBalanceDue,
        paymentMethod: 'Cash',
        transactionReference: cashTxnRef,
        payerName: payerName || 'Parent / Student',
        cashRegisterId: registerId,
        collectedBy: accountantUserId,
        receiptDate: new Date().toISOString(),
      };

      const insRec = await client.query(`
        INSERT INTO payment_receipts (
          receipt_number, payment_id, student_id, amount_paid, payment_method,
          transaction_reference, snapshot_data, is_cancelled
        ) VALUES ($1, $2, $3, $4, 'Cash', $5, $6, FALSE)
        RETURNING *
      `, [
        receiptNumber, payment.id, studentId, cleanAmount,
        cashTxnRef, JSON.stringify(snapshot)
      ]);

      // 9. Accountant activity log
      await client.query(`
        INSERT INTO accountant_activity_logs (
          accountant_id, action, target_type, target_id, amount, details
        ) VALUES ($1, 'CASH_COLLECTED', 'payment', $2, $3, $4)
      `, [
        accountantUserId, payment.id, cleanAmount,
        JSON.stringify({ ref: cashTxnRef, receiptNumber, registerId })
      ]);

      return {
        payment,
        receipt: insRec.rows[0],
        message: 'Cash payment collected and receipt generated successfully.',
      };
    });
  }

  // =====================================================================
  // 8. CASH REGISTER & BANK DEPOSIT RECONCILIATION
  // =====================================================================
  static async getOpenCashRegister(accountantUserId = null) {
    if (!isConfigured()) {
      return {
        id: 'mock-reg-1',
        session_date: new Date().toISOString().slice(0, 10),
        opening_balance: 5000,
        cash_collected: 12000,
        cash_deposited: 10000,
        closing_balance: 7000,
        status: 'open',
      };
    }

    const today = new Date().toISOString().slice(0, 10);
    const res = await query(`
      SELECT * FROM cash_registers
      WHERE session_date = $1
      ORDER BY created_at DESC LIMIT 1
    `, [today]);

    if (res.rows.length === 0) {
      // Auto open today's register
      const newReg = await query(`
        INSERT INTO cash_registers (
          register_name, accountant_id, opening_balance, cash_collected,
          cash_deposited, cash_refunded, closing_balance, session_date, status
        ) VALUES ('Main Fee Counter Register', $1, 0.00, 0.00, 0.00, 0.00, 0.00, $2, 'open')
        RETURNING *
      `, [accountantUserId, today]);
      return newReg.rows[0];
    }

    return res.rows[0];
  }

  static async recordCashDeposit({
    cashRegisterId,
    bankName,
    bankAccountNumber = '',
    depositSlipNumber = '',
    amount,
    depositSlipUrl = null,
    notes = '',
    accountantUserId,
  }) {
    const cleanAmount = toSafeDecimal(amount);
    if (cleanAmount <= 0) throw ApiError.badRequest('Deposit amount must be greater than zero.');
    if (!bankName || !bankName.trim()) throw ApiError.badRequest('Bank name is required.');

    return await withTransaction(async (client) => {
      const reg = await client.query(
        'SELECT * FROM cash_registers WHERE id = $1 FOR UPDATE',
        [cashRegisterId]
      );
      if (reg.rows.length === 0) throw ApiError.notFound('Cash register session not found.');
      const register = reg.rows[0];

      if (cleanAmount > Number(register.closing_balance)) {
        throw ApiError.badRequest(
          `Deposit amount ₹${cleanAmount} exceeds current physical cash balance ₹${register.closing_balance}.`
        );
      }

      // 1. Insert deposit record
      const insDep = await client.query(`
        INSERT INTO cash_deposit_records (
          cash_register_id, accountant_id, bank_name, bank_account_number,
          deposit_slip_number, amount, deposit_slip_url, notes, reconciliation_status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'completed')
        RETURNING *
      `, [
        cashRegisterId, accountantUserId, bankName.trim(), bankAccountNumber,
        depositSlipNumber, cleanAmount, depositSlipUrl, notes
      ]);

      // 2. Reduce physical cash in register
      const newDeposited = toSafeDecimal(Number(register.cash_deposited) + cleanAmount);
      const newClosing = toSafeDecimal(Number(register.closing_balance) - cleanAmount);

      await client.query(`
        UPDATE cash_registers
        SET cash_deposited = $1, closing_balance = $2 WHERE id = $3
      `, [newDeposited, newClosing, cashRegisterId]);

      // 3. Central Financial Transaction: Debit BANK_ACCOUNT, Credit CASH_IN_HAND
      const txNum = generateTransactionNumber('TXN-DEP');
      await client.query(`
        INSERT INTO financial_transactions (
          transaction_number, transaction_type, amount, account_debited,
          account_credited, reference_id, actor_id, description
        ) VALUES ($1, 'CASH_DEPOSIT', $2, 'BANK_ACCOUNT', 'CASH_IN_HAND', $3, $4, $5)
      `, [
        txNum, cleanAmount, insDep.rows[0].id, accountantUserId,
        `Bank Cash Deposit to ${bankName} (Slip: ${depositSlipNumber || 'N/A'})`
      ]);

      // 4. Log accountant action
      await client.query(`
        INSERT INTO accountant_activity_logs (
          accountant_id, action, target_type, target_id, amount, details
        ) VALUES ($1, 'CASH_DEPOSIT_RECORDED', 'deposit', $2, $3, $4)
      `, [
        accountantUserId, insDep.rows[0].id, cleanAmount,
        JSON.stringify({ bank: bankName, slip: depositSlipNumber, registerId: cashRegisterId })
      ]);

      return {
        ...insDep.rows[0],
        newCashInHand: newClosing,
        message: `Successfully recorded bank deposit of ₹${cleanAmount}. Cash in hand updated to ₹${newClosing}.`,
      };
    });
  }

  // =====================================================================
  // 9. RECEIPT DETAILS & VERIFICATION BY UNIQUE NUMBER
  // =====================================================================
  static async getReceiptDetails(receiptIdOrNumber) {
    if (!isConfigured()) {
      return {
        receipt_number: receiptIdOrNumber,
        amount_paid: 10000,
        payment_method: 'UPI',
        receipt_date: new Date().toISOString(),
        snapshot_data: { studentName: 'Demo Student', admissionNumber: 'ADM-001' },
      };
    }

    const res = await query(`
      SELECT pr.*, p.payment_number, p.transaction_reference, p.payment_mode,
             sp.first_name, sp.last_name, sp.admission_number, sp.roll_number, sp.profile_photo_url,
             b.name as branch_name, sec.name as section_name, y.name as year_name
      FROM payment_receipts pr
      JOIN payments p ON pr.payment_id = p.id
      JOIN student_profiles sp ON pr.student_id = sp.id
      LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
      LEFT JOIN branches b ON se.branch_id = b.id
      LEFT JOIN sections sec ON se.section_id = sec.id
      LEFT JOIN years y ON se.year_id = y.id
      WHERE pr.receipt_number = $1 OR pr.id::text = $1
    `, [receiptIdOrNumber]);

    if (res.rows.length === 0) throw ApiError.notFound('Official payment receipt not found.');
    return res.rows[0];
  }

  // =====================================================================
  // 10. CHAIRMAN FINANCIAL CONTROL OVERVIEW
  // =====================================================================
  static async getChairmanFinancialOverview() {
    if (!isConfigured()) {
      return {
        totalFeesAssigned: 12500000,
        totalFeesCollected: 8900000,
        totalOutstanding: 3600000,
        totalCashCollected: 2400000,
        totalOnlinePayments: 4500000,
        totalUpiBankPayments: 2000000,
        totalPendingUtrAmount: 180000,
        totalConcessions: 650000,
        cashInHandBalance: 125000,
        bankBalance: 7800000,
        recentAuditLogs: [],
      };
    }

    // 1. Aggregations from student fee accounts
    const accTotals = await query(`
      SELECT 
        COALESCE(SUM(total_fee), 0) as total_assigned,
        COALESCE(SUM(concession_amount), 0) as total_concessions,
        COALESCE(SUM(net_payable), 0) as total_net_payable,
        COALESCE(SUM(total_paid), 0) as total_collected,
        COALESCE(SUM(balance_due), 0) as total_outstanding
      FROM student_fee_accounts
      WHERE status != 'inactive'
    `);

    // 2. Aggregations by payment method
    const methodTotals = await query(`
      SELECT 
        COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN amount ELSE 0 END), 0) as cash_total,
        COALESCE(SUM(CASE WHEN payment_method IN ('razorpay_online', 'online_razorpay') THEN amount ELSE 0 END), 0) as online_total,
        COALESCE(SUM(CASE WHEN payment_method IN ('upi', 'bank_transfer', 'cheque') THEN amount ELSE 0 END), 0) as upi_bank_total
      FROM payments
      WHERE verification_status = 'verified'
    `);

    // 3. Pending UTR amount & count
    const pendingUtr = await query(`
      SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total
      FROM offline_payment_submissions WHERE status = 'pending_verification'
    `);

    // 4. Liquid cash in hand from latest registers
    const cashInHand = await query(`
      SELECT COALESCE(SUM(closing_balance), 0) as liquid_cash
      FROM cash_registers WHERE status = 'open'
    `);

    // 5. Total bank deposits
    const bankDeposits = await query(`
      SELECT COALESCE(SUM(amount), 0) as total_deposited
      FROM cash_deposit_records WHERE reconciliation_status = 'completed'
    `);

    // 6. Branch-wise collection report
    const branchBreakdown = await query(`
      SELECT 
        b.name as branch_name, b.code as branch_code,
        COALESCE(SUM(p.amount), 0) as collected_amount,
        COUNT(DISTINCT p.student_id) as paying_students_count
      FROM payments p
      JOIN student_profiles sp ON p.student_id = sp.id
      LEFT JOIN student_enrollments se ON se.student_id = sp.id
      LEFT JOIN branches b ON se.branch_id = b.id
      WHERE p.verification_status = 'verified'
      GROUP BY b.name, b.code
      ORDER BY collected_amount DESC
    `);

    // 7. Category-wise collection
    const categoryBreakdown = await query(`
      SELECT fh.name as category_name, fh.code as category_code,
             COALESCE(SUM(sfc.paid_amount), 0) as paid_amount,
             COALESCE(SUM(sfc.balance_amount), 0) as balance_amount
      FROM student_fee_charges sfc
      JOIN fee_heads fh ON sfc.fee_head_id = fh.id
      GROUP BY fh.name, fh.code
      ORDER BY paid_amount DESC
    `);

    // 8. Accountant-wise collection summary
    const accountantSummary = await query(`
      SELECT u.email as accountant_name, u.email,
             COUNT(p.id) as collection_count,
             COALESCE(SUM(p.amount), 0) as total_collected
      FROM payments p
      JOIN users u ON p.verified_by = u.id
      WHERE p.verification_status = 'verified'
      GROUP BY u.email
      ORDER BY total_collected DESC
    `);

    // 9. Recent financial transactions
    const recentTxns = await query(`
      SELECT * FROM financial_transactions
      ORDER BY created_at DESC LIMIT 15
    `);

    const a = accTotals.rows[0] || {};
    const m = methodTotals.rows[0] || {};

    return {
      totalFeesAssigned: toSafeDecimal(a.total_assigned),
      totalConcessions: toSafeDecimal(a.total_concessions),
      totalNetPayable: toSafeDecimal(a.total_net_payable),
      totalFeesCollected: toSafeDecimal(a.total_collected),
      totalOutstanding: toSafeDecimal(a.total_outstanding),
      totalCashCollected: toSafeDecimal(m.cash_total),
      totalOnlinePayments: toSafeDecimal(m.online_total),
      totalUpiBankPayments: toSafeDecimal(m.upi_bank_total),
      pendingUtrCount: Number(pendingUtr.rows[0]?.count || 0),
      totalPendingUtrAmount: toSafeDecimal(pendingUtr.rows[0]?.total),
      cashInHandBalance: toSafeDecimal(cashInHand.rows[0]?.liquid_cash),
      bankDepositTotal: toSafeDecimal(bankDeposits.rows[0]?.total_deposited),
      branchBreakdown: branchBreakdown.rows,
      categoryBreakdown: categoryBreakdown.rows,
      accountantSummary: accountantSummary.rows,
      recentTransactions: recentTxns.rows,
    };
  }

  // =====================================================================
  // 11. CONFIGURABLE CUSTOM FINANCIAL FIELDS
  // =====================================================================
  static async getCustomFieldDefinitions() {
    if (!isConfigured()) return [];
    const res = await query('SELECT * FROM financial_custom_field_definitions WHERE is_active = true ORDER BY id ASC');
    return res.rows;
  }

  static async createCustomFieldDefinition({
    fieldKey,
    fieldLabel,
    fieldType = 'text',
    isRequired = false,
    options = [],
    userId = null,
  }) {
    if (!fieldKey || !fieldLabel) throw ApiError.badRequest('Field key and label are required.');
    const cleanKey = fieldKey.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');

    const res = await query(`
      INSERT INTO financial_custom_field_definitions (
        field_key, field_label, field_type, is_required, options, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [cleanKey, fieldLabel.trim(), fieldType, isRequired, JSON.stringify(options), userId]);

    return res.rows[0];
  }

  static async saveCustomFieldValues({
    entityType,
    entityId,
    values = {}, // { field_key: field_value }
  }) {
    if (!entityType || !entityId) throw ApiError.badRequest('Entity type and ID are required.');
    const results = [];

    for (const [key, val] of Object.entries(values)) {
      const res = await query(`
        INSERT INTO financial_custom_field_values (entity_type, entity_id, field_key, field_value)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (entity_type, entity_id, field_key)
        DO UPDATE SET field_value = EXCLUDED.field_value
        RETURNING *
      `, [entityType, entityId, key, String(val)]);
      results.push(res.rows[0]);
    }
    return results;
  }

  // =====================================================================
  // 12. STUDENT & PARENT SELF-SERVICE DISCOVERY + GATEWAY CONFIG + REPORTS
  // =====================================================================
  static async getMyStudentsForFee(user) {
    if (!isConfigured()) {
      return [
        {
          id: 'stu-001',
          first_name: 'Aarav',
          last_name: 'Sharma',
          admission_number: 'ADM-2026-0881',
          roll_number: '2026-MPC-001',
          branch_code: 'MPC',
          branch_name: 'MPC (Mathematics, Physics, Chemistry)',
          section_name: 'Section A',
          year_name: '1st Year',
          academic_year_name: '2026–2027',
        },
      ];
    }

    const userRole = (user?.role || '').toLowerCase();
    const userId = user?.id || user?.userId;
    const userEmail = (user?.email || '').toLowerCase();
    const studentCode = user?.studentId || null;

    const baseSelect = `
      SELECT DISTINCT sp.id, sp.admission_number, sp.roll_number, sp.first_name, sp.last_name,
             sp.profile_photo_url, sp.primary_phone, sp.college_email,
             b.name as branch_name, b.code as branch_code,
             sec.name as section_name, y.name as year_name, ay.name as academic_year_name,
             COALESCE(sfa.total_fee, 0) as total_fee,
             COALESCE(sfa.net_payable, 0) as net_payable,
             COALESCE(sfa.total_paid, 0) as total_paid,
             COALESCE(sfa.balance_due, 0) as balance_due,
             COALESCE(sfa.payment_status, 'unpaid') as payment_status
      FROM student_profiles sp
      LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
      LEFT JOIN branches b ON se.branch_id = b.id
      LEFT JOIN sections sec ON se.section_id = sec.id
      LEFT JOIN years y ON se.year_id = y.id
      LEFT JOIN academic_years ay ON se.academic_year_id = ay.id
      LEFT JOIN student_fee_accounts sfa ON sfa.student_id = sp.id
    `;

    if (userRole === 'student') {
      const res = await query(
        `${baseSelect}
         WHERE sp.user_id = $1::uuid OR LOWER(sp.college_email) = $2 OR ($3::text IS NOT NULL AND (sp.admission_number = $3 OR sp.roll_number = $3))
         ORDER BY sp.admission_number ASC LIMIT 5`,
        [userId || null, userEmail, studentCode]
      ).catch(() => ({ rows: [] }));
      if (res.rows.length > 0) return res.rows;
    }

    if (userRole === 'parent') {
      const linkedRes = await query(
        `${baseSelect}
         JOIN parent_student_links psl ON psl.student_id = sp.id
         JOIN parent_profiles pp ON psl.parent_id = pp.id
         WHERE pp.user_id = $1::uuid OR LOWER(pp.email) = $2
         ORDER BY sp.admission_number ASC`,
        [userId || null, userEmail]
      ).catch(() => ({ rows: [] }));
      if (linkedRes.rows.length > 0) return linkedRes.rows;
    }

    // Admin / Accountant / Fallback when parent or demo student is not yet explicitly linked
    const fallbackRes = await query(
      `${baseSelect} ORDER BY sp.admission_number ASC LIMIT 10`
    );
    return fallbackRes.rows;
  }

  static async getPaymentGatewayConfig() {
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID || '';
    const razorpaySecret = process.env.RAZORPAY_KEY_SECRET || '';
    const isLive = Boolean(razorpayKeyId && razorpaySecret && !razorpayKeyId.includes('placeholder'));

    let college = {
      name: 'Apex Intermediate & Degree College',
      code: '24018',
      phone: '+91 98765-43210',
      email: 'support@collegeportal.edu',
      address: '',
      logo_url: '',
      upi_id: 'college.fees@sbi',
      bank_name: 'State Bank of India',
      account_number: '38920194821',
      ifsc: 'SBIN0001234',
    };

    if (isConfigured()) {
      try {
        const csRes = await query('SELECT college_name, code, logo_url, address, phone, email FROM college_settings ORDER BY id ASC LIMIT 1');
        if (csRes.rows[0]) {
          college = {
            ...college,
            name: csRes.rows[0].college_name || college.name,
            code: csRes.rows[0].code || college.code,
            logo_url: csRes.rows[0].logo_url || '',
            address: csRes.rows[0].address || '',
            phone: csRes.rows[0].phone || college.phone,
            email: csRes.rows[0].email || college.email,
          };
        }
        const lpRes = await query('SELECT college_name, logo_url, support_phone, support_email FROM login_portal_settings ORDER BY id ASC LIMIT 1');
        if (lpRes.rows[0]) {
          college.name = lpRes.rows[0].college_name || college.name;
          college.logo_url = lpRes.rows[0].logo_url || college.logo_url;
          college.phone = lpRes.rows[0].support_phone || college.phone;
          college.email = lpRes.rows[0].support_email || college.email;
        }
      } catch {
        // Safe fallback
      }
    }

    return {
      gateway: 'razorpay',
      gatewayLive: isLive,
      key: isLive ? razorpayKeyId : null,
      supportedMethods: [
        { id: 'upi', label: 'UPI (GPay, PhonePe, Paytm, BHIM)', enabled: true },
        { id: 'card', label: 'Debit / Credit Card', enabled: true },
        { id: 'netbanking', label: 'Net Banking', enabled: true },
        { id: 'wallet', label: 'Supported Wallets', enabled: true },
      ],
      partialPaymentAllowed: true,
      minPaymentAmount: 100,
      offlineProofAllowed: true,
      college,
    };
  }

  static async getAllTransactions({
    search = '',
    status = 'all',
    method = 'all',
    fromDate = '',
    toDate = '',
    limit = 50,
    offset = 0,
  } = {}) {
    if (!isConfigured()) {
      return { transactions: [], total: 0 };
    }

    let sql = `
      SELECT p.id, p.payment_number, p.receipt_number, p.amount, p.payment_method, p.payment_mode,
             p.transaction_date, p.transaction_reference, p.razorpay_payment_id, p.status,
             p.verification_status, p.notes,
             sp.id as student_id, sp.first_name, sp.last_name, sp.admission_number, sp.roll_number,
             b.code as branch_code, sec.name as section_name,
             u.email as verified_by_email
      FROM payments p
      JOIN student_profiles sp ON p.student_id = sp.id
      LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
      LEFT JOIN branches b ON se.branch_id = b.id
      LEFT JOIN sections sec ON se.section_id = sec.id
      LEFT JOIN users u ON p.verified_by = u.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'all') {
      params.push(status);
      sql += ` AND (p.status = $${params.length} OR p.verification_status = $${params.length})`;
    }
    if (method && method !== 'all') {
      params.push(method);
      sql += ` AND (p.payment_method = $${params.length} OR p.payment_mode = $${params.length})`;
    }
    if (fromDate) {
      params.push(fromDate);
      sql += ` AND DATE(p.transaction_date) >= $${params.length}`;
    }
    if (toDate) {
      params.push(toDate);
      sql += ` AND DATE(p.transaction_date) <= $${params.length}`;
    }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      sql += ` AND (sp.first_name ILIKE $${params.length} OR sp.last_name ILIKE $${params.length} OR sp.admission_number ILIKE $${params.length} OR sp.roll_number ILIKE $${params.length} OR p.receipt_number ILIKE $${params.length} OR p.transaction_reference ILIKE $${params.length})`;
    }

    sql += ' ORDER BY p.transaction_date DESC';
    params.push(Number(limit) || 50, Number(offset) || 0);
    sql += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const res = await query(sql, params);
    return { transactions: res.rows, total: res.rows.length };
  }

  static async getFinancialReports() {
    if (!isConfigured()) {
      return {
        dailyCollection: [],
        sectionCollection: [],
        categoryTotals: [],
        pendingDues: [],
      };
    }

    const dailyRes = await query(`
      SELECT DATE(transaction_date) as date,
             COUNT(*) as tx_count,
             COALESCE(SUM(amount), 0) as total_amount,
             COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN amount ELSE 0 END), 0) as cash_amount,
             COALESCE(SUM(CASE WHEN payment_method != 'cash' THEN amount ELSE 0 END), 0) as digital_amount
      FROM payments
      WHERE verification_status = 'verified'
      GROUP BY DATE(transaction_date)
      ORDER BY date DESC
      LIMIT 30
    `);

    const sectionRes = await query(`
      SELECT COALESCE(b.code, 'General') as branch_code,
             COALESCE(sec.name, 'All Sections') as section_name,
             COUNT(DISTINCT sfa.student_id) as student_count,
             COALESCE(SUM(sfa.net_payable), 0) as total_assigned,
             COALESCE(SUM(sfa.total_paid), 0) as total_collected,
             COALESCE(SUM(sfa.balance_due), 0) as total_pending
      FROM student_fee_accounts sfa
      JOIN student_profiles sp ON sfa.student_id = sp.id
      LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
      LEFT JOIN branches b ON se.branch_id = b.id
      LEFT JOIN sections sec ON se.section_id = sec.id
      GROUP BY b.code, sec.name
      ORDER BY total_collected DESC
    `);

    const categoryRes = await query(`
      SELECT fh.id, fh.name as category_name, fh.code as category_code,
             COUNT(DISTINCT sfc.student_fee_account_id) as student_count,
             COALESCE(SUM(sfc.net_amount), 0) as total_assigned,
             COALESCE(SUM(sfc.paid_amount), 0) as total_collected,
             COALESCE(SUM(sfc.balance_amount), 0) as total_pending
      FROM student_fee_charges sfc
      JOIN fee_heads fh ON sfc.fee_head_id = fh.id
      GROUP BY fh.id, fh.name, fh.code
      ORDER BY total_assigned DESC
    `);

    const pendingDuesRes = await query(`
      SELECT sp.id as student_id, sp.first_name, sp.last_name, sp.admission_number, sp.roll_number, sp.primary_phone,
             b.code as branch_code, sec.name as section_name,
             sfa.net_payable, sfa.total_paid, sfa.balance_due, sfa.payment_status
      FROM student_fee_accounts sfa
      JOIN student_profiles sp ON sfa.student_id = sp.id
      LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
      LEFT JOIN branches b ON se.branch_id = b.id
      LEFT JOIN sections sec ON se.section_id = sec.id
      WHERE sfa.balance_due > 0
      ORDER BY sfa.balance_due DESC
      LIMIT 50
    `);

    return {
      dailyCollection: dailyRes.rows,
      sectionCollection: sectionRes.rows,
      categoryTotals: categoryRes.rows,
      pendingDues: pendingDuesRes.rows,
    };
  }
}

export default AdvancedAccountingService;
