import crypto from 'crypto';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { toPaise, fromPaise, invalidateFeeCaches } from './feeMaster.service.js';
import { PaymentLedgerService } from './paymentLedger.service.js';

const genNo = (prefix) => `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

export const AccountantTreasuryService = {
  // ------------------ 1. Cash Register Sessions & Discrepancy Governance ------------------
  async listCashRegisters(actor) {
    const role = String(actor?.role || '').toLowerCase();
    const isAdmin = ['chairman', 'super_admin', 'principal'].includes(role);
    return (
      await query(
        `SELECT cr.*, u.email AS accountant_email
         FROM cash_registers cr
         LEFT JOIN users u ON u.id = cr.accountant_id
         WHERE ($1::boolean = TRUE OR cr.accountant_id = $2)
         ORDER BY cr.created_at DESC LIMIT 100`,
        [isAdmin, actor?.id || null]
      )
    ).rows;
  },

  async openCashRegister(payload, actor) {
    return withTransaction(async (client) => {
      const openExist = await client.query(
        "SELECT id FROM cash_registers WHERE accountant_id = $1 AND status = 'open' LIMIT 1 FOR UPDATE",
        [actor.id]
      );
      if (openExist.rows.length) {
        throw ApiError.conflict('Accountant already has an active open cash register session. Close it before opening another.', 'REGISTER_ALREADY_OPEN');
      }

      const code = genNo('CREG');
      const row = (
        await client.query(
          `INSERT INTO cash_registers (
             session_code, register_name, accountant_id, opening_balance, cash_collected,
             cash_deposited, cash_refunded, cash_handed_over, expected_closing_cash,
             closing_balance, session_date, opening_time, status, notes
           ) VALUES ($1,$2,$3,$4,0,0,0,0,$4,0,CURRENT_DATE,CURRENT_TIMESTAMP,'open',$5) RETURNING *`,
          [code, payload.registerName, actor.id, payload.openingBalance, payload.notes || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO accountant_activity_logs (accountant_id, action, target_type, target_id, amount, details)
         VALUES ($1,'REGISTER_OPENED','cash_register',$2,$3,$4)`,
        [actor.id, row.id, payload.openingBalance, JSON.stringify({ code })]
      );
      return row;
    });
  },

  async closeCashRegister(registerId, payload, actor) {
    return withTransaction(async (client) => {
      const cr = (await client.query('SELECT * FROM cash_registers WHERE id = $1 FOR UPDATE', [registerId])).rows[0];
      if (!cr) throw ApiError.notFound('Cash register session not found');
      if (cr.status !== 'open') throw ApiError.conflict(`Register is already ${cr.status}`);

      // Strict Formula: Opening + Cash Received - Authorized Refunds - Cash Handed Over / Deposited
      const expectedPaise =
        toPaise(cr.opening_balance) +
        toPaise(cr.cash_collected) -
        toPaise(cr.cash_refunded) -
        toPaise(cr.cash_handed_over) -
        toPaise(cr.cash_deposited);

      const countedPaise = toPaise(payload.actualCountedCash);
      const diffPaise = countedPaise - expectedPaise;
      const expectedAmt = fromPaise(expectedPaise);
      const diffAmt = fromPaise(diffPaise);
      const hasDiscrepancy = diffPaise !== 0;

      if (hasDiscrepancy && (!payload.discrepancyReason || payload.discrepancyReason.trim().length < 4)) {
        throw ApiError.badRequest(
          `Cash discrepancy detected (Expected ₹${expectedAmt}, Counted ₹${payload.actualCountedCash}, Difference ₹${diffAmt}). Written explanation is mandatory.`,
          'DISCREPANCY_REASON_REQUIRED'
        );
      }

      const upd = (
        await client.query(
          `UPDATE cash_registers
           SET expected_closing_cash = $2,
               actual_counted_cash = $3,
               closing_balance = $3,
               discrepancy_amount = $4,
               discrepancy_reason = $5,
               discrepancy_flagged = $6,
               status = 'closed',
               notes = COALESCE($7, notes),
               closed_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [cr.id, expectedAmt, payload.actualCountedCash, diffAmt, payload.discrepancyReason || null, hasDiscrepancy, payload.notes || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO accountant_activity_logs (accountant_id, action, target_type, target_id, amount, details)
         VALUES ($1,'REGISTER_CLOSED','cash_register',$2,$3,$4)`,
        [actor.id, cr.id, payload.actualCountedCash, JSON.stringify({ expectedAmt, counted: payload.actualCountedCash, diffAmt, hasDiscrepancy })]
      );

      // Flag discrepancy via notification for Chairman review cleanly!
      if (hasDiscrepancy) {
        const chairs = (await client.query("SELECT id FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE")).rows;
        for (const c of chairs) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
             VALUES ($1,$2,$3,'CASH_DISCREPANCY_FLAGGED','/dashboard/chairman/fees/reconciliation')`,
            [c.id, `Cash Register Discrepancy: ${cr.session_code}`, `Register ${cr.session_code} closed with ₹${diffAmt} variance (Expected ₹${expectedAmt}, Actual ₹${payload.actualCountedCash}).`]
          );
        }
      }

      invalidateFeeCaches();
      return upd;
    });
  },

  async reviewRegisterDiscrepancy(registerId, { reviewNotes = '' }, actor) {
    const upd = (
      await query(
        `UPDATE cash_registers
         SET status = 'reconciled', chairman_reviewed_by = $2, chairman_reviewed_at = CURRENT_TIMESTAMP, chairman_review_notes = $3
         WHERE id = $1 RETURNING *`,
        [registerId, actor.id, reviewNotes || 'Reviewed by Chairman']
      )
    ).rows[0];
    if (!upd) throw ApiError.notFound('Cash register session not found');
    invalidateFeeCaches();
    return upd;
  },

  // ------------------ 2. Physical Cash Collection (Separate From Online Gateway!) ------------------
  async recordCashCollection(payload, actor) {
    return withTransaction(async (client) => {
      const reg = (
        await client.query(
          "SELECT * FROM cash_registers WHERE accountant_id = $1 AND status = 'open' ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
          [actor.id]
        )
      ).rows[0];
      if (!reg) {
        throw ApiError.conflict('Please open an active Accountant Cash Register session before collecting physical cash', 'NO_OPEN_CASH_REGISTER');
      }

      const payOutcome = await PaymentLedgerService.recordVerifiedPaymentTx(client, {
        studentId: payload.studentId,
        feeHeadId: payload.feeHeadId || null,
        installmentId: payload.installmentId || null,
        amount: payload.amountReceived,
        paymentMode: 'cash',
        paymentMethod: 'cash',
        payerName: payload.payerName,
        remarks: payload.remarks || 'Counter cash collection',
        actorId: actor.id,
      });

      const collNo = genNo('CASH');
      const collRow = (
        await client.query(
          `INSERT INTO cash_collections (
             collection_number, cash_register_id, payment_id, receipt_id, student_id,
             fee_agreement_id, fee_head_id, installment_id, payer_name, amount_received,
             collection_time, received_by, remarks, supporting_doc_url
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,COALESCE($11::timestamptz, CURRENT_TIMESTAMP),$12,$13,$14) RETURNING *`,
          [
            collNo, reg.id, payOutcome.payment.id, payOutcome.receipt.id, payload.studentId,
            payOutcome.account.fee_agreement_id || null, payload.feeHeadId || null, payload.installmentId || null,
            payload.payerName, payload.amountReceived, payload.collectionTime || null,
            actor.id, payload.remarks || null, payload.supportingDocUrl || null,
          ]
        )
      ).rows[0];

      const newCollected = fromPaise(toPaise(reg.cash_collected) + toPaise(payload.amountReceived));
      const newExpected = fromPaise(
        toPaise(reg.opening_balance) + toPaise(newCollected) - toPaise(reg.cash_refunded) - toPaise(reg.cash_handed_over) - toPaise(reg.cash_deposited)
      );

      await client.query(
        'UPDATE cash_registers SET cash_collected = $2, expected_closing_cash = $3 WHERE id = $1',
        [reg.id, newCollected, newExpected]
      );

      await client.query(
        `INSERT INTO accountant_activity_logs (accountant_id, action, target_type, target_id, amount, details)
         VALUES ($1,'CASH_COLLECTED','cash_collection',$2,$3,$4)`,
        [actor.id, collRow.id, payload.amountReceived, JSON.stringify({ collNo, receiptNumber: payOutcome.receipt.receipt_number })]
      );

      return { cashCollection: collRow, ...payOutcome };
    });
  },

  // ------------------ 3. Cash Handovers & Bank Deposits (Zero Double-Counting!) ------------------
  async createCashHandover(payload, actor) {
    return withTransaction(async (client) => {
      const reg = (await client.query('SELECT * FROM cash_registers WHERE id = $1 FOR UPDATE', [payload.cashRegisterId])).rows[0];
      if (!reg) throw ApiError.notFound('Cash register session not found');

      if (payload.cashCollectionIds?.length) {
        const already = await client.query(
          'SELECT collection_number FROM cash_collections WHERE id = ANY($1::uuid[]) AND (is_handed_over = TRUE OR is_deposited = TRUE)',
          [payload.cashCollectionIds]
        );
        if (already.rows.length) {
          throw ApiError.conflict(`Cash collection ${already.rows[0].collection_number} has already been handed over or deposited`, 'DUPLICATE_CASH_CUSTODY_TRANSFER');
        }
        await client.query('UPDATE cash_collections SET is_handed_over = TRUE WHERE id = ANY($1::uuid[])', [payload.cashCollectionIds]);
      }

      const availableCashPaise =
        toPaise(reg.opening_balance) + toPaise(reg.cash_collected) - toPaise(reg.cash_refunded) - toPaise(reg.cash_handed_over) - toPaise(reg.cash_deposited);
      if (toPaise(payload.amount) > availableCashPaise) {
        throw ApiError.badRequest(`Handover ₹${payload.amount} exceeds un-transferred register cash balance ₹${fromPaise(availableCashPaise)}`, 'INSUFFICIENT_REGISTER_CASH');
      }

      const movNo = genNo('HOV');
      const mov = (
        await client.query(
          `INSERT INTO cash_movements (
             movement_number, movement_type, cash_register_id, accountant_id, recipient_id, recipient_name,
             amount, cash_collection_ids, supporting_doc_url, remarks, confirmation_status
           ) VALUES ($1,'HANDOVER',$2,$3,$4,$5,$6,$7,$8,$9,'pending_confirmation') RETURNING *`,
          [movNo, reg.id, actor.id, payload.recipientId || null, payload.recipientName, payload.amount, JSON.stringify(payload.cashCollectionIds || []), payload.supportingDocUrl || null, payload.remarks || null]
        )
      ).rows[0];

      const newHandover = fromPaise(toPaise(reg.cash_handed_over) + toPaise(payload.amount));
      await client.query('UPDATE cash_registers SET cash_handed_over = $2 WHERE id = $1', [reg.id, newHandover]);

      await client.query(
        `INSERT INTO financial_transactions (transaction_number, transaction_type, amount, account_debited, account_credited, reference_id, actor_id, description)
         VALUES ($1,'CASH_HANDOVER',$2,'INSTITUTION_VAULT','CASH_IN_HAND',$3,$4,$5)`,
        [genNo('FTX'), payload.amount, mov.id, actor.id, `Custody handover ${movNo} to ${payload.recipientName} (not new fee income)`]
      );

      invalidateFeeCaches();
      return mov;
    });
  },

  async confirmCashHandover(movementId, { decision = 'confirmed', notes = '' }, actor) {
    const upd = (
      await query(
        `UPDATE cash_movements
         SET confirmation_status = $2, confirmed_by = $3, confirmed_at = CURRENT_TIMESTAMP, confirmation_notes = $4
         WHERE id = $1 RETURNING *`,
        [movementId, decision, actor.id, notes || null]
      )
    ).rows[0];
    if (!upd) throw ApiError.notFound('Cash handover movement not found');
    invalidateFeeCaches();
    return upd;
  },

  async recordBankDeposit(payload, actor) {
    return withTransaction(async (client) => {
      let reg = null;
      if (payload.cashRegisterId) {
        reg = (await client.query('SELECT * FROM cash_registers WHERE id = $1 FOR UPDATE', [payload.cashRegisterId])).rows[0];
        if (!reg) throw ApiError.notFound('Cash register not found');
        const avail = toPaise(reg.opening_balance) + toPaise(reg.cash_collected) - toPaise(reg.cash_refunded) - toPaise(reg.cash_handed_over) - toPaise(reg.cash_deposited);
        if (toPaise(payload.amount) > avail) {
          throw ApiError.badRequest(`Deposit amount ₹${payload.amount} exceeds available register cash ₹${fromPaise(avail)}`, 'INSUFFICIENT_REGISTER_CASH');
        }
      }

      if (payload.cashCollectionIds?.length) {
        const already = await client.query(
          'SELECT collection_number FROM cash_collections WHERE id = ANY($1::uuid[]) AND (is_handed_over = TRUE OR is_deposited = TRUE)',
          [payload.cashCollectionIds]
        );
        if (already.rows.length) {
          throw ApiError.conflict(`Collection ${already.rows[0].collection_number} already transferred or deposited`, 'DUPLICATE_BANK_DEPOSIT');
        }
        await client.query('UPDATE cash_collections SET is_deposited = TRUE WHERE id = ANY($1::uuid[])', [payload.cashCollectionIds]);
      }

      const movNo = genNo('DEP');
      const mov = (
        await client.query(
          `INSERT INTO cash_movements (
             movement_number, movement_type, cash_register_id, accountant_id, recipient_name,
             amount, cash_collection_ids, supporting_doc_url, remarks, confirmation_status
           ) VALUES ($1,'BANK_DEPOSIT',$2,$3,$4,$5,$6,$7,$8,'pending_confirmation') RETURNING *`,
          [movNo, payload.cashRegisterId || null, actor.id, payload.bankName, payload.amount, JSON.stringify(payload.cashCollectionIds || []), payload.depositSlipUrl || null, payload.notes || null]
        )
      ).rows[0];

      const maskedAcct = payload.bankAccountNumber.length > 4 ? `XXXX${payload.bankAccountNumber.slice(-4)}` : payload.bankAccountNumber;
      const dep = (
        await client.query(
          `INSERT INTO cash_deposit_records (
             deposit_code, cash_movement_id, cash_register_id, accountant_id, bank_name,
             bank_account_number, deposit_slip_number, amount, deposit_date, deposit_slip_url,
             cash_collection_ids, verification_status, reconciliation_status, notes
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9::date, CURRENT_DATE),$10,$11,'pending_verification','pending',$12) RETURNING *`,
          [movNo, mov.id, payload.cashRegisterId || null, actor.id, payload.bankName, maskedAcct, payload.depositSlipNumber, payload.amount, payload.depositDate || null, payload.depositSlipUrl || null, JSON.stringify(payload.cashCollectionIds || []), payload.notes || null]
        )
      ).rows[0];

      if (reg) {
        const newDep = fromPaise(toPaise(reg.cash_deposited) + toPaise(payload.amount));
        await client.query('UPDATE cash_registers SET cash_deposited = $2 WHERE id = $1', [reg.id, newDep]);
      }

      // Custody transfer ONLY (BANK_ACCOUNT debited, CASH_IN_HAND credited — ZERO FEE_INCOME!)
      await client.query(
        `INSERT INTO financial_transactions (transaction_number, transaction_type, amount, account_debited, account_credited, reference_id, actor_id, description)
         VALUES ($1,'BANK_TRANSFER',$2,'BANK_ACCOUNT','CASH_IN_HAND',$3,$4,$5)`,
        [genNo('FTX'), payload.amount, dep.id, actor.id, `Bank deposit ${movNo} (${payload.bankName} slip ${payload.depositSlipNumber})`]
      );

      invalidateFeeCaches();
      return dep;
    });
  },

  async verifyBankDeposit(depositId, { decision = 'verified', notes = '' }, actor) {
    return withTransaction(async (client) => {
      const dep = (
        await client.query(
          `UPDATE cash_deposit_records
           SET verification_status = $2::varchar, reconciliation_status = CASE WHEN $2::varchar = 'verified' THEN 'completed' ELSE 'rejected' END,
               verified_by = $3, verified_at = CURRENT_TIMESTAMP, verification_notes = $4
           WHERE id = $1 RETURNING *`,
          [depositId, decision, actor.id, notes || null]
        )
      ).rows[0];
      if (!dep) throw ApiError.notFound('Bank deposit record not found');
      if (dep.cash_movement_id) {
        await client.query(
          "UPDATE cash_movements SET confirmation_status = $2, confirmed_by = $3, confirmed_at = CURRENT_TIMESTAMP WHERE id = $1",
          [dep.cash_movement_id, decision === 'verified' ? 'confirmed' : 'rejected', actor.id]
        );
      }
      invalidateFeeCaches();
      return dep;
    });
  },

  // ------------------ 4. Financial Reconciliation & 18 Reports ------------------
  async getReconciliationSummary() {
    const [paymentsRes, cashCustodyRes, ledRes, registersRes, handoversRes, depositsRes] = await Promise.all([
      query(
        `SELECT
           COALESCE(SUM(amount) FILTER (WHERE verification_status = 'verified' AND status IN ('success','completed')), 0)::numeric(14,2) AS verified_student_collections,
           COALESCE(SUM(amount) FILTER (WHERE payment_method = 'cash' AND verification_status = 'verified'), 0)::numeric(14,2) AS total_cash_collected_from_students,
           COALESCE(SUM(amount) FILTER (WHERE payment_method <> 'cash' AND verification_status = 'verified'), 0)::numeric(14,2) AS total_non_cash_collected
         FROM payments`
      ),
      query(
        `SELECT
           (SELECT COALESCE(SUM(amount_received), 0)::numeric(14,2) FROM cash_collections) AS itemized_cash_collections,
           (SELECT COALESCE(SUM(amount), 0)::numeric(14,2) FROM cash_movements WHERE movement_type = 'HANDOVER') AS total_handed_over,
           (SELECT COALESCE(SUM(amount), 0)::numeric(14,2) FROM cash_deposit_records) AS total_bank_deposited,
           (SELECT COALESCE(SUM(opening_balance + cash_collected - cash_refunded - cash_handed_over - cash_deposited), 0)::numeric(14,2) FROM cash_registers WHERE status = 'open') AS currently_held_cash,
           (SELECT COUNT(*)::int FROM cash_registers WHERE discrepancy_flagged = TRUE) AS discrepancy_count`
      ),
      query(
        `SELECT
           COALESCE(SUM(credit) FILTER (WHERE entry_type = 'payment_received'), 0)::numeric(14,2) AS ledger_credited_payments,
           COALESCE(SUM(debit) FILTER (WHERE entry_type = 'refund_issued'), 0)::numeric(14,2) AS ledger_refunds
         FROM fee_ledger_entries`
      ),
      query('SELECT cr.*, u.email AS accountant_email FROM cash_registers cr LEFT JOIN users u ON u.id = cr.accountant_id ORDER BY cr.created_at DESC LIMIT 40'),
      query('SELECT cm.*, u.email AS accountant_email FROM cash_movements cm LEFT JOIN users u ON u.id = cm.accountant_id ORDER BY cm.created_at DESC LIMIT 40'),
      query('SELECT cd.*, u.email AS accountant_email FROM cash_deposit_records cd LEFT JOIN users u ON u.id = cd.accountant_id ORDER BY cd.created_at DESC LIMIT 40'),
    ]);

    return {
      studentPaymentsSummary: paymentsRes.rows[0],
      cashCustodySummary: cashCustodyRes.rows[0],
      ledgerSummary: ledRes.rows[0],
      registers: registersRes.rows,
      handovers: handoversRes.rows,
      deposits: depositsRes.rows,
    };
  },

  async generateReport(reportType = 'daily_collection', filters = {}) {
    const df = filters.dateFrom || null;
    const dt = filters.dateTo || null;
    const bId = filters.branchId ? Number(filters.branchId) : null;
    const ayId = filters.academicYearId ? Number(filters.academicYearId) : null;

    switch (reportType) {
      case 'daily_cash':
        return (await query("SELECT cc.collection_number, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, cc.payer_name, cc.amount_received, cc.collection_time, u.email AS accountant_email FROM cash_collections cc JOIN student_profiles sp ON sp.id = cc.student_id LEFT JOIN users u ON u.id = cc.received_by WHERE ($1::date IS NULL OR DATE(cc.collection_time) >= $1::date) AND ($2::date IS NULL OR DATE(cc.collection_time) <= $2::date) ORDER BY cc.collection_time DESC LIMIT 250", [df, dt])).rows;
      case 'daily_online':
        return (await query("SELECT p.payment_number, p.receipt_number, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, p.amount, p.payment_method, p.razorpay_payment_id, p.transaction_date FROM payments p JOIN student_profiles sp ON sp.id = p.student_id WHERE p.payment_method <> 'cash' AND p.verification_status = 'verified' AND ($1::date IS NULL OR DATE(p.transaction_date) >= $1::date) AND ($2::date IS NULL OR DATE(p.transaction_date) <= $2::date) ORDER BY p.transaction_date DESC LIMIT 250", [df, dt])).rows;
      case 'outstanding_fees':
      case 'overdue_fees':
        return (await query("SELECT sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, sp.primary_phone, b.code AS branch_code, s.code AS section_code, sfa.net_payable, sfa.total_paid, sfa.balance_due, sfa.status FROM student_fee_accounts sfa JOIN student_profiles sp ON sp.id = sfa.student_id LEFT JOIN student_enrollments se ON se.student_id = sfa.student_id AND se.academic_year_id = sfa.academic_year_id LEFT JOIN branches b ON b.id = se.branch_id LEFT JOIN sections s ON s.id = se.section_id WHERE sfa.balance_due > 0 AND ($1::int IS NULL OR sfa.academic_year_id = $1) AND ($2::int IS NULL OR se.branch_id = $2) ORDER BY sfa.balance_due DESC LIMIT 250", [ayId, bId])).rows;
      case 'branch_collection':
        return (await query("SELECT b.code AS branch_code, b.name AS branch_name, COUNT(sfa.id)::int AS accounts, COALESCE(SUM(sfa.net_payable),0)::numeric(14,2) AS expected, COALESCE(SUM(sfa.total_paid),0)::numeric(14,2) AS collected, COALESCE(SUM(sfa.balance_due),0)::numeric(14,2) AS outstanding FROM branches b LEFT JOIN student_enrollments se ON se.branch_id = b.id LEFT JOIN student_fee_accounts sfa ON sfa.student_id = se.student_id WHERE b.is_deleted = FALSE GROUP BY b.id ORDER BY b.display_order ASC")).rows;
      case 'cash_register_summary':
        return (await query('SELECT cr.session_code, cr.session_date, u.email AS accountant_email, cr.opening_balance, cr.cash_collected, cr.cash_handed_over, cr.cash_deposited, cr.expected_closing_cash, cr.actual_counted_cash, cr.discrepancy_amount, cr.status FROM cash_registers cr LEFT JOIN users u ON u.id = cr.accountant_id ORDER BY cr.created_at DESC LIMIT 150')).rows;
      case 'cash_handovers':
        return (await query("SELECT cm.movement_number, cm.amount, cm.recipient_name, cm.confirmation_status, cm.movement_date, u.email AS accountant_email FROM cash_movements cm LEFT JOIN users u ON u.id = cm.accountant_id WHERE cm.movement_type = 'HANDOVER' ORDER BY cm.created_at DESC LIMIT 150")).rows;
      case 'bank_deposits':
      case 'pending_deposits':
        return (await query("SELECT cd.deposit_code, cd.bank_name, cd.deposit_slip_number, cd.amount, cd.deposit_date, cd.verification_status, u.email AS accountant_email FROM cash_deposit_records cd LEFT JOIN users u ON u.id = cd.accountant_id WHERE ($1 <> 'pending_deposits' OR cd.verification_status = 'pending_verification') ORDER BY cd.created_at DESC LIMIT 150", [reportType])).rows;
      case 'discrepancies':
        return (await query('SELECT cr.session_code, cr.session_date, cr.expected_closing_cash, cr.actual_counted_cash, cr.discrepancy_amount, cr.discrepancy_reason, cr.chairman_reviewed_at, u.email AS accountant_email FROM cash_registers cr LEFT JOIN users u ON u.id = cr.accountant_id WHERE cr.discrepancy_flagged = TRUE ORDER BY cr.created_at DESC')).rows;
      case 'refunds':
        return (await query("SELECT rr.refund_number, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, rr.refund_type, rr.requested_amount, rr.approved_amount, rr.status, rr.created_at FROM refund_requests rr JOIN student_profiles sp ON sp.id = rr.student_id ORDER BY rr.created_at DESC LIMIT 150")).rows;
      case 'concessions':
      case 'scholarships':
        return (await query("SELECT sc.concession_name, sc.concession_type, sc.amount, sc.status, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, sc.created_at FROM student_concessions sc JOIN student_profiles sp ON sp.id = sc.student_id ORDER BY sc.created_at DESC LIMIT 150")).rows;
      case 'accountant_activity':
        return (await query('SELECT aal.*, u.email AS accountant_email FROM accountant_activity_logs aal LEFT JOIN users u ON u.id = aal.accountant_id ORDER BY aal.created_at DESC LIMIT 200')).rows;
      default:
        return (await query("SELECT p.payment_number, p.receipt_number, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, p.amount, p.payment_method, p.verification_status, p.transaction_date FROM payments p JOIN student_profiles sp ON sp.id = p.student_id WHERE p.verification_status = 'verified' ORDER BY p.transaction_date DESC LIMIT 250")).rows;
    }
  },
};
