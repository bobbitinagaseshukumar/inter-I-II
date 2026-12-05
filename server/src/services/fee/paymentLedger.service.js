import crypto from 'crypto';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { sendTransactionalEmail } from '../email.service.js';
import { toPaise, fromPaise, invalidateFeeCaches } from './feeMaster.service.js';

const genNo = (prefix) => `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

export function safeTimingEqualHex(a, b) {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export const PaymentLedgerService = {
  async assertStudentAccess(actor, studentId) {
    const role = String(actor?.role || '').toLowerCase();
    if (['chairman', 'super_admin', 'principal', 'accountant'].includes(role)) return true;

    if (role === 'student') {
      const own = (await query('SELECT id FROM student_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      if (!own || own.id !== studentId) {
        throw ApiError.forbidden('Students may only access their own fee records', 'FEE_STUDENT_OWN_ONLY');
      }
      return true;
    }

    if (role === 'parent') {
      const link = (
        await query(
          `SELECT psl.student_id FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE pp.user_id = $1 AND psl.student_id = $2 LIMIT 1`,
          [actor.id, studentId]
        )
      ).rows[0];
      if (!link) {
        throw ApiError.forbidden('Parents may only access linked children fee records', 'FEE_PARENT_WARD_ONLY');
      }
      return true;
    }

    throw ApiError.forbidden('Unauthorized to access financial records');
  },

  async getStudentFinancialPortal(actor, targetStudentId = null) {
    const role = String(actor?.role || '').toLowerCase();
    let linkedStudents = [];

    if (role === 'student') {
      linkedStudents = (await query('SELECT id, admission_number, TRIM(CONCAT(first_name,\' \',last_name)) AS full_name FROM student_profiles WHERE user_id = $1 AND is_deleted = FALSE', [actor.id])).rows;
    } else if (role === 'parent') {
      linkedStudents = (
        await query(
          `SELECT sp.id, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS full_name
           FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           JOIN student_profiles sp ON sp.id = psl.student_id AND sp.is_deleted = FALSE
           WHERE pp.user_id = $1 ORDER BY sp.first_name ASC`,
          [actor.id]
        )
      ).rows;
    } else if (targetStudentId) {
      linkedStudents = (await query('SELECT id, admission_number, TRIM(CONCAT(first_name,\' \',last_name)) AS full_name FROM student_profiles WHERE id = $1 AND is_deleted = FALSE', [targetStudentId])).rows;
    }

    if (!linkedStudents.length) return { linkedStudents: [], account: null, agreement: null, installments: [], payments: [], receipts: [], concessions: [], ledger: [], settings: {} };

    const activeStudentId = targetStudentId || linkedStudents[0].id;
    await this.assertStudentAccess(actor, activeStudentId);

    const [accRes, agRes, payRes, recRes, conRes, ledRes, setRes] = await Promise.all([
      query(
        `SELECT sfa.*, ay.name AS academic_year_name, b.code AS branch_code, b.name AS branch_name,
                s.code AS section_code, fs.name AS structure_name
         FROM student_fee_accounts sfa
         JOIN academic_years ay ON ay.id = sfa.academic_year_id
         LEFT JOIN student_enrollments se ON se.student_id = sfa.student_id AND se.academic_year_id = sfa.academic_year_id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN sections s ON s.id = se.section_id
         LEFT JOIN fee_structures fs ON fs.id = sfa.fee_structure_id
         WHERE sfa.student_id = $1 ORDER BY sfa.created_at DESC LIMIT 1`,
        [activeStudentId]
      ),
      query('SELECT * FROM fee_agreements WHERE student_id = $1 AND status = \'active\' ORDER BY created_at DESC LIMIT 1', [activeStudentId]),
      query('SELECT * FROM payments WHERE student_id = $1 ORDER BY transaction_date DESC LIMIT 100', [activeStudentId]),
      query('SELECT * FROM payment_receipts WHERE student_id = $1 AND is_cancelled = FALSE ORDER BY receipt_date DESC LIMIT 100', [activeStudentId]),
      query('SELECT * FROM student_concessions WHERE student_id = $1 ORDER BY created_at DESC', [activeStudentId]),
      query('SELECT * FROM fee_ledger_entries WHERE student_id = $1 ORDER BY created_at DESC LIMIT 150', [activeStudentId]),
      query('SELECT allow_student_online_payment, active_gateway_provider FROM fee_settings WHERE id = 1 LIMIT 1'),
    ]);

    const account = accRes.rows[0] || null;
    const installments = account ? (await query('SELECT * FROM fee_installments WHERE student_fee_account_id = $1 ORDER BY installment_number ASC', [account.id])).rows : [];

    return {
      linkedStudents,
      activeStudentId,
      account,
      agreement: agRes.rows[0] || null,
      installments,
      payments: payRes.rows,
      receipts: recRes.rows,
      concessions: conRes.rows,
      ledger: ledRes.rows,
      settings: setRes.rows[0] || {},
    };
  },

  // ------------------ 1. Canonical Payment Recording & Allocation (Inside DB Tx) ------------------
  async recordVerifiedPaymentTx(client, {
    studentId,
    academicYearId = null,
    paymentOrderId = null,
    installmentId = null,
    feeHeadId = null,
    amount,
    paymentMode,
    paymentMethod,
    gatewayPaymentId = null,
    gatewaySignature = null,
    transactionReference = null,
    payerName = null,
    remarks = null,
    actorId = null,
  }) {
    const cleanAmt = fromPaise(toPaise(amount));
    if (cleanAmt <= 0) throw ApiError.badRequest('Payment amount must be positive');

    const acc = (
      await client.query(
        `SELECT sfa.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                sp.user_id AS student_user_id, ay.name AS academic_year_name, b.code AS branch_code, b.name AS branch_name,
                fa.id AS ag_id, fa.agreement_number, fa.workflow_status, fa.status AS ag_status
         FROM student_fee_accounts sfa
         JOIN student_profiles sp ON sp.id = sfa.student_id
         LEFT JOIN academic_years ay ON ay.id = sfa.academic_year_id
         LEFT JOIN student_enrollments se ON se.student_id = sfa.student_id AND se.academic_year_id = sfa.academic_year_id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN fee_agreements fa ON fa.id = sfa.fee_agreement_id
         WHERE sfa.student_id = $1 AND ($2::int IS NULL OR sfa.academic_year_id = $2)
         ORDER BY sfa.created_at DESC LIMIT 1 FOR UPDATE OF sfa`,
        [studentId, academicYearId]
      )
    ).rows[0];

    if (!acc) throw ApiError.notFound('Active student fee account not found');
    if (acc.ag_status === 'cancelled' || acc.workflow_status === 'cancelled') {
      throw ApiError.conflict('Cannot record payment against a cancelled fee agreement', 'AGREEMENT_CANCELLED');
    }

    const settings = (await client.query('SELECT * FROM fee_settings WHERE id = 1 LIMIT 1')).rows[0] || { allow_advance_payment: true, allow_multi_installment_allocation: true };
    const prevBalancePaise = toPaise(acc.balance_due);
    const paidPaise = toPaise(cleanAmt);

    if (paidPaise > prevBalancePaise && !settings.allow_advance_payment) {
      throw ApiError.badRequest(`Payment ₹${cleanAmt} exceeds outstanding balance ₹${fromPaise(prevBalancePaise)}`, 'EXCEEDS_OUTSTANDING');
    }
    if (prevBalancePaise === 0 && !settings.allow_advance_payment) {
      throw ApiError.badRequest('No outstanding fee balance remains');
    }

    const receiptNumber = genNo('REC');
    const paymentNumber = genNo('PAY');
    const finalRef = transactionReference || gatewayPaymentId || paymentNumber;

    const paymentRow = (
      await client.query(
        `INSERT INTO payments (
           payment_order_id, student_id, student_fee_account_id, fee_agreement_id,
           razorpay_payment_id, razorpay_signature, payment_mode, payment_method,
           amount, payment_number, receipt_number, transaction_reference,
           payer_name, received_by, status, verification_status, verified_by, verified_at, notes
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'success','verified',$14,CURRENT_TIMESTAMP,$15) RETURNING *`,
        [
          paymentOrderId, studentId, acc.id, acc.ag_id || null,
          gatewayPaymentId, gatewaySignature, paymentMode, paymentMethod,
          cleanAmt, paymentNumber, receiptNumber, finalRef,
          payerName || acc.student_name, actorId, remarks || null,
        ]
      )
    ).rows[0];

    // Allocate payment safely across installments
    let remPaise = paidPaise;
    let allocatedInstId = installmentId || null;
    const instList = (await client.query('SELECT * FROM fee_installments WHERE student_fee_account_id = $1 ORDER BY installment_number ASC FOR UPDATE', [acc.id])).rows;

    if (installmentId) {
      const target = instList.find((i) => i.id === Number(installmentId));
      if (!target) throw ApiError.notFound('Target installment not found');
      const targetBal = toPaise(target.balance_amount);
      const toAlloc = Math.min(remPaise, targetBal);
      if (toAlloc > 0) {
        const newPaid = fromPaise(toPaise(target.paid_amount) + toAlloc);
        const newBal = fromPaise(targetBal - toAlloc);
        await client.query(
          "UPDATE fee_installments SET paid_amount = $2::numeric, balance_amount = $3::numeric, status = CASE WHEN $3::numeric <= 0 THEN 'paid' ELSE 'partially_paid' END, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
          [target.id, newPaid, newBal]
        );
        await client.query('INSERT INTO payment_allocations (payment_id, fee_installment_id, allocated_amount) VALUES ($1,$2,$3)', [paymentRow.id, target.id, fromPaise(toAlloc)]);
        remPaise -= toAlloc;
      }
    }

    if (remPaise > 0 && settings.allow_multi_installment_allocation) {
      for (const inst of instList) {
        if (remPaise <= 0) break;
        if (installmentId && inst.id === Number(installmentId)) continue;
        const ib = toPaise(inst.balance_amount);
        if (ib <= 0) continue;
        const toAlloc = Math.min(remPaise, ib);
        const newPaid = fromPaise(toPaise(inst.paid_amount) + toAlloc);
        const newBal = fromPaise(ib - toAlloc);
        await client.query(
          "UPDATE fee_installments SET paid_amount = $2::numeric, balance_amount = $3::numeric, status = CASE WHEN $3::numeric <= 0 THEN 'paid' ELSE 'partially_paid' END, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
          [inst.id, newPaid, newBal]
        );
        await client.query('INSERT INTO payment_allocations (payment_id, fee_installment_id, allocated_amount) VALUES ($1,$2,$3)', [paymentRow.id, inst.id, fromPaise(toAlloc)]);
        if (!allocatedInstId) allocatedInstId = inst.id;
        remPaise -= toAlloc;
      }
    }

    const creditAdvance = remPaise > 0 ? fromPaise(remPaise) : 0;
    const newTotalPaid = fromPaise(toPaise(acc.total_paid) + paidPaise);
    const newBalanceDue = Math.max(0, fromPaise(prevBalancePaise - paidPaise));
    const newCredit = fromPaise(toPaise(acc.credit_balance) + toPaise(creditAdvance));
    const nextAccStatus = newBalanceDue <= 0 ? 'paid' : 'partially_paid';

    const updAcc = (
      await client.query(
        `UPDATE student_fee_accounts
         SET total_paid = $2, balance_due = $3, credit_balance = $4, status = $5, payment_status = $5, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [acc.id, newTotalPaid, newBalanceDue, newCredit, nextAccStatus]
      )
    ).rows[0];

    // Ledger Entry + Centralized Double-Entry Transaction
    await client.query(
      `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description, created_by)
       VALUES ($1,$2,'payment_received',$3,'payment',0,$4,$5,$6,$7)`,
      [acc.id, studentId, paymentRow.id, cleanAmt, newBalanceDue, `Verified ${paymentMethod} payment (${receiptNumber})`, actorId]
    );

    const debitAcct = paymentMode === 'cash' ? 'CASH_IN_HAND' : 'BANK_ACCOUNT';
    await client.query(
      `INSERT INTO financial_transactions (transaction_number, transaction_type, amount, account_debited, account_credited, reference_id, student_id, actor_id, description)
       VALUES ($1,$2,$3,$4,'STUDENT_FEE_INCOME',$5,$6,$7,$8)`,
      [genNo('FTX'), paymentMode === 'cash' ? 'CASH_COLLECTION' : 'STUDENT_FEE_COLLECTION', cleanAmt, debitAcct, paymentRow.id, studentId, actorId, `${paymentMethod} fee receipt ${receiptNumber}`]
    );

    // Single Official Receipt Snapshot Using College Branding
    const college = (await client.query('SELECT * FROM college_settings LIMIT 1')).rows[0] || { college_name: 'College Portal' };
    const receiptSnap = {
      collegeName: college.college_name,
      collegeLogoUrl: college.logo_url || null,
      collegeAddress: college.address || '',
      receiptNumber,
      receiptDate: new Date().toISOString(),
      studentName: acc.student_name,
      admissionNumber: acc.admission_number,
      branch: acc.branch_name || acc.branch_code,
      academicYear: acc.academic_year_name,
      agreementNumber: acc.agreement_number || null,
      payerName: payerName || acc.student_name,
      amountPaid: cleanAmt,
      paymentMethod,
      transactionReference: finalRef,
      previousBalance: fromPaise(prevBalancePaise),
      remainingBalance: newBalanceDue,
    };

    const receiptRow = (
      await client.query(
        `INSERT INTO payment_receipts (
           receipt_number, payment_id, student_id, academic_year_id, fee_agreement_id, installment_id, fee_head_id,
           received_by, amount_paid, payment_method, transaction_reference, snapshot_data
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [
          receiptNumber, paymentRow.id, studentId, acc.academic_year_id, acc.ag_id || null,
          allocatedInstId, feeHeadId, actorId, cleanAmt, paymentMethod, finalRef, JSON.stringify(receiptSnap),
        ]
      )
    ).rows[0];

    await client.query(
      `INSERT INTO payment_verification_logs (payment_id, action, reviewer_id, remarks)
       VALUES ($1,'VERIFIED',$2,$3)`,
      [paymentRow.id, actorId, remarks || `Verified via ${paymentMethod}`]
    );

    if (acc.student_user_id) {
      await client.query(
        `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
         VALUES ($1,$2,$3,'FEE_RECEIPT_ISSUED','/dashboard/student/fees')`,
        [acc.student_user_id, `Fee Receipt Issued: ${receiptNumber}`, `Payment of ₹${cleanAmt.toLocaleString('en-IN')} confirmed. Remaining balance: ₹${newBalanceDue.toLocaleString('en-IN')}.`]
      );
    }

    const notifyTargets = (
      await client.query(
        `SELECT DISTINCT COALESCE(u.email, pu.email) AS email
         FROM student_profiles sp
         LEFT JOIN users u ON u.id = sp.user_id
         LEFT JOIN parent_student_links psl ON psl.student_id = sp.id
         LEFT JOIN parent_profiles pp ON pp.id = psl.parent_id
         LEFT JOIN users pu ON pu.id = pp.user_id
         WHERE sp.id = $1 AND COALESCE(u.email, pu.email) IS NOT NULL`,
        [studentId]
      )
    ).rows.map((r) => r.email);

    invalidateFeeCaches();
    return { payment: paymentRow, receipt: receiptRow, account: updAcc, notifyTargets };
  },

  // ------------------ 2. Gateway Orders, Strict HMAC Verification & Idempotent Webhook ------------------
  async createPaymentOrder(payload, actor) {
    await this.assertStudentAccess(actor, payload.studentId);
    const role = String(actor?.role || '').toLowerCase();
    const settings = (await query('SELECT * FROM fee_settings WHERE id = 1 LIMIT 1')).rows[0] || { allow_student_online_payment: true };
    if (role === 'student' && !settings.allow_student_online_payment) {
      throw ApiError.forbidden('Student self-service payments are disabled; parent payment required');
    }

    const acc = (await query('SELECT * FROM student_fee_accounts WHERE student_id = $1 ORDER BY created_at DESC LIMIT 1', [payload.studentId])).rows[0];
    if (!acc) throw ApiError.notFound('Student fee account not found');
    const bal = toPaise(acc.balance_due);
    const reqAmt = toPaise(payload.amount);
    if (bal <= 0) throw ApiError.badRequest('No outstanding fee balance remains');
    if (reqAmt > bal) throw ApiError.badRequest(`Requested amount ₹${payload.amount} exceeds outstanding ₹${fromPaise(bal)}`);

    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
    const isLive = Boolean(keyId && keySecret && !keyId.includes('placeholder'));
    let orderId = `order_${crypto.randomBytes(10).toString('hex')}`;

    if (isLive) {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const r = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: reqAmt, currency: 'INR', receipt: genNo('ORD'), notes: { studentId: payload.studentId, installmentId: payload.installmentId || '' } }),
      });
      if (!r.ok) throw ApiError.badRequest(`Payment gateway initialization failed: ${await r.text()}`);
      orderId = (await r.json()).id;
    }

    const ins = (
      await query(
        `INSERT INTO payment_orders (student_id, student_fee_account_id, razorpay_order_id, amount, currency, receipt_number, status, created_by, installment_id, notes)
         VALUES ($1,$2,$3,$4,'INR',$5,'created',$6,$7,$8) RETURNING *`,
        [payload.studentId, acc.id, orderId, payload.amount, genNo('REC'), actor?.id || null, payload.installmentId || null, JSON.stringify({ feeHeadId: payload.feeHeadId || null, paymentMethod: payload.paymentMethod })]
      )
    ).rows[0];

    return { ...ins, key: isLive ? keyId : 'rzp_test_sandbox', gatewayLive: isLive };
  },

  async verifyGatewayPayment(payload, actor) {
    const secret = process.env.RAZORPAY_KEY_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'rzp_test_placeholder_secret');
    if (!secret) {
      throw ApiError.internal('Payment gateway secret is not configured in production.');
    }
    const expectedSig = crypto.createHmac('sha256', secret).update(`${payload.razorpayOrderId}|${payload.razorpayPaymentId}`).digest('hex');
    if (!safeTimingEqualHex(expectedSig, payload.razorpaySignature)) {
      throw ApiError.badRequest('Cryptographic payment signature verification failed', 'INVALID_PAYMENT_SIGNATURE');
    }

    const res = await withTransaction(async (client) => {
      const ord = (await client.query('SELECT * FROM payment_orders WHERE razorpay_order_id = $1 FOR UPDATE', [payload.razorpayOrderId])).rows[0];
      if (!ord) throw ApiError.notFound('Payment order not found');
      if (actor) await this.assertStudentAccess(actor, ord.student_id);

      const dupPay = await client.query('SELECT id FROM payments WHERE razorpay_payment_id = $1', [payload.razorpayPaymentId]);
      if (dupPay.rows.length) {
        throw ApiError.conflict(`Gateway payment ${payload.razorpayPaymentId} already processed`, 'DUPLICATE_GATEWAY_PAYMENT');
      }

      await client.query("UPDATE payment_orders SET status = 'paid' WHERE id = $1", [ord.id]);
      const notes = typeof ord.notes === 'string' ? JSON.parse(ord.notes) : ord.notes || {};
      return this.recordVerifiedPaymentTx(client, {
        studentId: ord.student_id,
        paymentOrderId: ord.id,
        installmentId: payload.installmentId || ord.installment_id || null,
        feeHeadId: notes.feeHeadId || null,
        amount: ord.amount,
        paymentMode: 'online_razorpay',
        paymentMethod: payload.paymentMethod || notes.paymentMethod || 'upi',
        gatewayPaymentId: payload.razorpayPaymentId,
        gatewaySignature: payload.razorpaySignature,
        actorId: actor?.id || ord.created_by || null,
        remarks: `Verified gateway payment for order ${payload.razorpayOrderId}`,
      });
    });

    for (const email of res.notifyTargets || []) {
      await sendTransactionalEmail({
        to: email,
        subject: `Official Fee Receipt: ${res.receipt.receipt_number}`,
        textContent: `Payment of ₹${res.receipt.amount_paid} verified cleanly. Receipt: ${res.receipt.receipt_number}. Remaining balance: ₹${res.account.balance_due}.`,
      }).catch(() => {});
    }
    return res;
  },

  async processWebhook(rawBody, signatureHeader) {
    const webhookSecret =
      process.env.RAZORPAY_WEBHOOK_SECRET ||
      process.env.RAZORPAY_KEY_SECRET ||
      (process.env.NODE_ENV === 'production' ? '' : 'rzp_test_placeholder_secret');
    if (!webhookSecret) {
      throw ApiError.internal('Payment webhook secret is not configured in production.');
    }
    const rawStr = typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody);
    const expected = crypto.createHmac('sha256', webhookSecret).update(rawStr).digest('hex');

    if (!safeTimingEqualHex(expected, signatureHeader || '')) {
      throw ApiError.forbidden('Invalid payment webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
    }

    const body = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
    const eventId = body.event_id || body.id || `${body.event}:${body.payload?.payment?.entity?.id || 'evt'}`;
    const eventType = body.event || 'payment.captured';

    return withTransaction(async (client) => {
      const seen = await client.query('SELECT id FROM payment_webhook_events WHERE event_id = $1 FOR UPDATE', [eventId]);
      if (seen.rows.length) {
        return { duplicate: true, eventId, status: 'duplicate_ignored' };
      }

      const entity = body.payload?.payment?.entity || {};
      const orderId = entity.order_id;
      const paymentId = entity.id;

      if (eventType === 'payment.failed') {
        if (orderId) await client.query("UPDATE payment_orders SET status = 'failed' WHERE razorpay_order_id = $1", [orderId]);
        await client.query(
          "INSERT INTO payment_webhook_events (event_id, event_type, payload, signature_verified, processed_status) VALUES ($1,$2,$3,TRUE,'processed')",
          [eventId, eventType, JSON.stringify(body)]
        );
        return { duplicate: false, eventId, status: 'failed_recorded_balance_unchanged' };
      }

      if (eventType === 'payment.captured' && orderId && paymentId) {
        const dupPay = await client.query('SELECT id FROM payments WHERE razorpay_payment_id = $1', [paymentId]);
        if (!dupPay.rows.length) {
          const ord = (await client.query('SELECT * FROM payment_orders WHERE razorpay_order_id = $1 FOR UPDATE', [orderId])).rows[0];
          if (ord && ord.status !== 'paid') {
            await client.query("UPDATE payment_orders SET status = 'paid' WHERE id = $1", [ord.id]);
            await this.recordVerifiedPaymentTx(client, {
              studentId: ord.student_id,
              paymentOrderId: ord.id,
              installmentId: ord.installment_id || null,
              amount: ord.amount,
              paymentMode: 'online_razorpay',
              paymentMethod: entity.method || 'upi',
              gatewayPaymentId: paymentId,
              gatewaySignature: signatureHeader,
              remarks: `Webhook confirmed (${eventType})`,
            });
          }
        }
      }

      await client.query(
        "INSERT INTO payment_webhook_events (event_id, event_type, payload, signature_verified, processed_status) VALUES ($1,$2,$3,TRUE,'processed')",
        [eventId, eventType, JSON.stringify(body)]
      );
      return { duplicate: false, eventId, status: 'processed' };
    });
  },

  // ------------------ 3. Discounts, Scholarships & Concessions (NEVER Recorded as Cash!) ------------------
  async applyConcession(payload, actor) {
    return withTransaction(async (client) => {
      const acc = (await client.query('SELECT * FROM student_fee_accounts WHERE student_id = $1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE', [payload.studentId])).rows[0];
      if (!acc) throw ApiError.notFound('Student fee account not found');

      if (toPaise(payload.amount) > toPaise(acc.balance_due)) {
        throw ApiError.badRequest(`Concession ₹${payload.amount} exceeds eligible remaining payable balance ₹${acc.balance_due}`, 'CONCESSION_EXCEEDS_PAYABLE');
      }

      if (payload.scholarshipId) {
        const dupSch = await client.query("SELECT id FROM student_concessions WHERE student_id = $1 AND scholarship_id = $2 AND status IN ('pending','approved')", [payload.studentId, payload.scholarshipId]);
        if (dupSch.rows.length) {
          throw ApiError.conflict('Duplicate scholarship already applied to this student', 'DUPLICATE_SCHOLARSHIP');
        }
      }

      const row = (
        await client.query(
          `INSERT INTO student_concessions (student_id, student_fee_account_id, scholarship_id, concession_name, concession_type, amount, reason, supporting_document_url, status, requested_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9) RETURNING *`,
          [payload.studentId, acc.id, payload.scholarshipId || null, payload.concessionName, payload.concessionType, payload.amount, payload.reason, payload.supportingDocUrl || null, actor?.id || null]
        )
      ).rows[0];

      await client.query(
        "INSERT INTO concession_approval_logs (concession_id, action, actor_id, comments) VALUES ($1,'submitted',$2,$3)",
        [row.id, actor?.id || null, payload.reason]
      );
      return row;
    });
  },

  async reviewConcession(concessionId, { decision = 'approved', comments = '' }, actor) {
    return withTransaction(async (client) => {
      const con = (await client.query('SELECT * FROM student_concessions WHERE id = $1 FOR UPDATE', [concessionId])).rows[0];
      if (!con) throw ApiError.notFound('Concession request not found');
      if (con.status !== 'pending') throw ApiError.conflict(`Concession already ${con.status}`);

      if (decision === 'rejected') {
        const rej = (await client.query("UPDATE student_concessions SET status = 'rejected', rejection_reason = $2 WHERE id = $1 RETURNING *", [con.id, comments || 'Rejected'])).rows[0];
        await client.query("INSERT INTO concession_approval_logs (concession_id, action, actor_id, comments) VALUES ($1,'rejected',$2,$3)", [con.id, actor?.id || null, comments || 'Rejected']);
        return rej;
      }

      const acc = (await client.query('SELECT * FROM student_fee_accounts WHERE id = $1 FOR UPDATE', [con.student_fee_account_id])).rows[0];
      if (!acc) throw ApiError.notFound('Linked fee account not found');
      const conPaise = toPaise(con.amount);
      const curBalPaise = toPaise(acc.balance_due);
      if (conPaise > curBalPaise) throw ApiError.badRequest('Approved concession exceeds current payable balance');

      const newConcessionTotal = fromPaise(toPaise(acc.concession_amount) + conPaise);
      const newScholarship = con.scholarship_id ? fromPaise(toPaise(acc.scholarship_discount) + conPaise) : Number(acc.scholarship_discount || 0);
      const newNetPayable = Math.max(0, fromPaise(toPaise(acc.net_payable) - conPaise));
      const newBalanceDue = Math.max(0, fromPaise(curBalPaise - conPaise));
      const nextStatus = newBalanceDue <= 0 ? 'paid' : Number(acc.total_paid) > 0 ? 'partially_paid' : 'unpaid';

      // Reduce payable obligation strictly — NEVER add to total_paid!
      await client.query(
        `UPDATE student_fee_accounts
         SET concession_amount = $2, scholarship_discount = $3, net_payable = $4, balance_due = $5,
             status = $6, payment_status = $6, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [acc.id, newConcessionTotal, newScholarship, newNetPayable, newBalanceDue, nextStatus]
      );

      // Recalculate unpaid installments proportionally or reduce from last pending installment
      const pendingInst = (await client.query('SELECT * FROM fee_installments WHERE student_fee_account_id = $1 AND balance_amount > 0 ORDER BY installment_number DESC LIMIT 1 FOR UPDATE', [acc.id])).rows[0];
      if (pendingInst) {
        const decPaise = Math.min(conPaise, toPaise(pendingInst.balance_amount));
        await client.query(
          "UPDATE fee_installments SET amount = GREATEST(0, amount - $2::numeric), balance_amount = GREATEST(0, balance_amount - $2::numeric), status = CASE WHEN (balance_amount - $2::numeric) <= 0 THEN 'paid' ELSE status END WHERE id = $1",
          [pendingInst.id, fromPaise(decPaise)]
        );
      }

      const app = (
        await client.query(
          "UPDATE student_concessions SET status = 'approved', approved_by = $2, approved_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *",
          [con.id, actor?.id || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description, created_by)
         VALUES ($1,$2,$3,$4,'concession',0,$5,$6,$7,$8)`,
        [acc.id, con.student_id, con.scholarship_id ? 'scholarship_applied' : 'concession_applied', con.id, con.amount, newBalanceDue, `Approved ${con.concession_type}: ${con.concession_name} (obligation reduced, not cash)`, actor?.id || null]
      );
      await client.query("INSERT INTO concession_approval_logs (concession_id, action, actor_id, comments) VALUES ($1,'approved',$2,$3)", [con.id, actor?.id || null, comments || 'Approved']);
      invalidateFeeCaches();
      return app;
    });
  },

  // ------------------ 4. Refunds (Linked Strictly to Original Verified Payment) ------------------
  async requestRefund(payload, actor) {
    return withTransaction(async (client) => {
      const pay = (await client.query('SELECT * FROM payments WHERE id = $1 AND student_id = $2 FOR UPDATE', [payload.paymentId, payload.studentId])).rows[0];
      if (!pay || pay.verification_status !== 'verified') throw ApiError.notFound('Original verified payment transaction not found');

      const prevRef = (await client.query("SELECT COALESCE(SUM(requested_amount), 0)::numeric AS s FROM refund_requests WHERE payment_id = $1 AND status IN ('pending','approved','processed')", [pay.id])).rows[0].s;
      const maxRefundable = fromPaise(toPaise(pay.amount) - toPaise(prevRef));
      if (toPaise(payload.requestedAmount) > toPaise(maxRefundable)) {
        throw ApiError.badRequest(`Refund ₹${payload.requestedAmount} exceeds refundable payment amount ₹${maxRefundable}`, 'REFUND_EXCEEDS_PAYMENT');
      }

      const row = (
        await client.query(
          `INSERT INTO refund_requests (refund_number, student_id, payment_id, refund_type, requested_amount, reason, status, requested_by)
           VALUES ($1,$2,$3,$4,$5,$6,'pending',$7) RETURNING *`,
          [genNo('REF'), payload.studentId, payload.paymentId, payload.refundType, payload.requestedAmount, payload.reason, actor?.id || null]
        )
      ).rows[0];
      return row;
    });
  },

  async approveRefund(refundId, { decision = 'approved', rejectionReason = '' }, actor) {
    const row = (
      await query(
        `UPDATE refund_requests
         SET status = $2::varchar,
             approved_amount = CASE WHEN $2::varchar = 'approved' THEN requested_amount ELSE NULL END,
             approved_by = $3, approved_at = CURRENT_TIMESTAMP,
             rejection_reason = CASE WHEN $2::varchar = 'rejected' THEN $4 ELSE NULL END
         WHERE id = $1 AND status = 'pending' RETURNING *`,
        [refundId, decision, actor?.id || null, rejectionReason || 'Rejected by governance']
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Pending refund request not found');
    invalidateFeeCaches();
    return row;
  },

  async processRefund(refundId, { refundChannel, transactionReference }, actor) {
    return withTransaction(async (client) => {
      const rr = (await client.query('SELECT * FROM refund_requests WHERE id = $1 FOR UPDATE', [refundId])).rows[0];
      if (!rr) throw ApiError.notFound('Refund request not found');
      if (rr.status !== 'approved') throw ApiError.conflict(`Only Chairman-approved refunds can be disbursed (current: ${rr.status})`);

      const pay = (await client.query('SELECT * FROM payments WHERE id = $1', [rr.payment_id])).rows[0];
      const acc = (await client.query('SELECT * FROM student_fee_accounts WHERE id = $1 FOR UPDATE', [pay.student_fee_account_id])).rows[0];
      const refAmt = Number(rr.approved_amount || rr.requested_amount);

      const tx = (
        await client.query(
          `INSERT INTO refund_transactions (refund_request_id, amount, refund_channel, transaction_reference, status, processed_by)
           VALUES ($1,$2,$3,$4,'completed',$5) RETURNING *`,
          [rr.id, refAmt, refundChannel, transactionReference, actor?.id || null]
        )
      ).rows[0];

      await client.query("UPDATE refund_requests SET status = 'processed' WHERE id = $1", [rr.id]);

      const newPaid = Math.max(0, fromPaise(toPaise(acc.total_paid) - toPaise(refAmt)));
      const newBal = fromPaise(toPaise(acc.balance_due) + toPaise(refAmt));
      await client.query(
        "UPDATE student_fee_accounts SET total_paid = $2::numeric, balance_due = $3::numeric, status = CASE WHEN $3::numeric <= 0 THEN 'paid' ELSE 'partially_paid' END WHERE id = $1",
        [acc.id, newPaid, newBal]
      );

      if (refundChannel === 'cash') {
        const reg = (await client.query("SELECT * FROM cash_registers WHERE accountant_id = $1 AND status = 'open' ORDER BY created_at DESC LIMIT 1 FOR UPDATE", [actor.id])).rows[0];
        if (reg) {
          await client.query('UPDATE cash_registers SET cash_refunded = cash_refunded + $2 WHERE id = $1', [reg.id, refAmt]);
        }
      }

      // Preserve original payment cleanly! Record refund ledger & financial transactions
      await client.query(
        `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description, created_by)
         VALUES ($1,$2,'refund_issued',$3,'refund',$4,0,$5,$6,$7)`,
        [acc.id, rr.student_id, rr.id, refAmt, newBal, `Refund processed (${rr.refund_number}) via ${refundChannel}`, actor?.id || null]
      );
      await client.query(
        `INSERT INTO financial_transactions (transaction_number, transaction_type, amount, account_debited, account_credited, reference_id, student_id, actor_id, description)
         VALUES ($1,'REFUND',$2,'STUDENT_FEE_INCOME',$3,$4,$5,$6,$7)`,
        [genNo('FTX'), refAmt, refundChannel === 'cash' ? 'CASH_IN_HAND' : 'BANK_ACCOUNT', rr.id, rr.student_id, actor?.id || null, `Refund ${rr.refund_number} (${transactionReference})`]
      );
      invalidateFeeCaches();
      return { refundRequest: rr, refundTransaction: tx };
    });
  },

  // ------------------ 5. Explicit Late Fees & Payment Reminders ------------------
  async applyLateFee({ studentId, installmentId = null, lateFeeAmount = null, reason }, actor) {
    return withTransaction(async (client) => {
      const acc = (await client.query('SELECT * FROM student_fee_accounts WHERE student_id = $1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE', [studentId])).rows[0];
      if (!acc) throw ApiError.notFound('Student fee account not found');
      const policy = (await client.query('SELECT * FROM fee_late_policies WHERE is_active = TRUE ORDER BY id DESC LIMIT 1')).rows[0] || { penalty_amount: 250, penalty_type: 'fixed', grace_period_days: 7 };
      const chargeAmt = Number(lateFeeAmount || policy.penalty_amount || 250);
      if (chargeAmt <= 0) throw ApiError.badRequest('Late fee charge must be positive');

      const lf = (
        await client.query(
          `INSERT INTO late_fee_records (student_fee_account_id, fee_installment_id, policy_id, late_fee_amount, calculation_basis, reason, applied_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [acc.id, installmentId, policy.id || null, chargeAmt, `${policy.penalty_type} after ${policy.grace_period_days}d grace`, reason, actor?.id || null]
        )
      ).rows[0];

      const newLate = fromPaise(toPaise(acc.late_fee_applied) + toPaise(chargeAmt));
      const newNet = fromPaise(toPaise(acc.net_payable) + toPaise(chargeAmt));
      const newBal = fromPaise(toPaise(acc.balance_due) + toPaise(chargeAmt));
      await client.query('UPDATE student_fee_accounts SET late_fee_applied = $2, net_payable = $3, balance_due = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [acc.id, newLate, newNet, newBal]);

      await client.query(
        `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description, created_by)
         VALUES ($1,$2,'late_fee_applied',$3,'late_fee',$4,0,$5,$6,$7)`,
        [acc.id, studentId, lf.id, chargeAmt, newBal, reason, actor?.id || null]
      );
      invalidateFeeCaches();
      return lf;
    });
  },

  async waiveLateFee(lateFeeId, { reason = 'Authorized waiver' }, actor) {
    return withTransaction(async (client) => {
      const lf = (await client.query("SELECT * FROM late_fee_records WHERE id = $1 AND status = 'applied' FOR UPDATE", [lateFeeId])).rows[0];
      if (!lf) throw ApiError.notFound('Applied late fee record not found');
      const acc = (await client.query('SELECT * FROM student_fee_accounts WHERE id = $1 FOR UPDATE', [lf.student_fee_account_id])).rows[0];

      const upd = (await client.query("UPDATE late_fee_records SET status = 'waived', waived_by = $2, waived_at = CURRENT_TIMESTAMP, waiver_reason = $3 WHERE id = $1 RETURNING *", [lf.id, actor?.id || null, reason])).rows[0];
      const wPaise = toPaise(lf.late_fee_amount);
      const newNet = Math.max(0, fromPaise(toPaise(acc.net_payable) - wPaise));
      const newBal = Math.max(0, fromPaise(toPaise(acc.balance_due) - wPaise));
      await client.query('UPDATE student_fee_accounts SET net_payable = $2, balance_due = $3 WHERE id = $1', [acc.id, newNet, newBal]);
      await client.query(
        `INSERT INTO fee_ledger_entries (student_fee_account_id, student_id, entry_type, reference_id, reference_type, debit, credit, running_balance, description, created_by)
         VALUES ($1,$2,'adjustment',$3,'late_fee_waiver',0,$4,$5,$6,$7)`,
        [acc.id, acc.student_id, lf.id, lf.late_fee_amount, newBal, `Late fee waived: ${reason}`, actor?.id || null]
      );
      invalidateFeeCaches();
      return upd;
    });
  },

  async sendPaymentReminders({ studentIds = [], reminderType = 'overdue', customMessage = '' }, actor) {
    const settings = (await query('SELECT reminder_cooldown_hours FROM fee_settings WHERE id = 1 LIMIT 1')).rows[0] || { reminder_cooldown_hours: 24 };
    const dueAccounts = (
      await query(
        `SELECT sfa.student_id, sfa.balance_due, sp.first_name, sp.user_id,
                COALESCE(u.email, pu.email) AS contact_email, pu.id AS parent_user_id
         FROM student_fee_accounts sfa
         JOIN student_profiles sp ON sp.id = sfa.student_id
         LEFT JOIN users u ON u.id = sp.user_id
         LEFT JOIN parent_student_links psl ON psl.student_id = sp.id
         LEFT JOIN parent_profiles pp ON pp.id = psl.parent_id
         LEFT JOIN users pu ON pu.id = pp.user_id
         WHERE sfa.balance_due > 0
           AND ($1::uuid[] IS NULL OR sfa.student_id = ANY($1::uuid[]))`,
        [studentIds.length ? studentIds : null]
      )
    ).rows;

    const sent = [];
    for (const d of dueAccounts) {
      // Respect cooldown interval — never spam within cooldown_hours!
      const recent = await query(
        "SELECT id FROM fee_reminders WHERE student_id = $1 AND sent_at >= NOW() - ($2::text || ' hours')::interval LIMIT 1",
        [d.student_id, String(settings.reminder_cooldown_hours || 24)]
      );
      if (recent.rows.length) continue;

      const msg = customMessage || `Reminder: Outstanding college fee balance of ₹${Number(d.balance_due).toLocaleString('en-IN')} is pending for ${d.first_name}.`;
      const rRow = (
        await query(
          "INSERT INTO fee_reminders (student_id, reminder_type, channel, sent_to, message_body, status) VALUES ($1,$2,'notification',$3,$4,'sent') RETURNING *",
          [d.student_id, reminderType, d.contact_email || 'portal-user', msg]
        )
      ).rows[0];
      sent.push(rRow);

      for (const uid of [d.user_id, d.parent_user_id].filter(Boolean)) {
        await query(
          "INSERT INTO notifications (user_id, title, message, notification_type, action_url) VALUES ($1,'Fee Payment Reminder',$2,'FEE_REMINDER','/dashboard/parent/fees')",
          [uid, msg]
        );
      }
      if (d.contact_email) {
        await sendTransactionalEmail({ to: d.contact_email, subject: 'College Fee Payment Reminder', textContent: msg }).catch(() => {});
      }
    }
    return { sentCount: sent.length, reminders: sent };
  },
};

