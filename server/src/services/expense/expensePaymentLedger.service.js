import crypto from 'crypto';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { toPaise, fromPaise, invalidateExpenseCaches } from './expenseMaster.service.js';

const genNo = (prefix) => `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

export const ExpensePaymentLedgerService = {
  async listPayableRequests() {
    return (
      await query(
        `SELECT er.*, ec.name AS category_name, v.vendor_name, b.code AS branch_code, d.name AS department_name,
                u.email AS requester_email,
                GREATEST(0, COALESCE(er.approved_amount, er.estimated_amount) - er.paid_amount)::numeric(14,2) AS remaining_payable
         FROM expense_requests er
         LEFT JOIN expense_categories ec ON ec.id = er.category_id
         LEFT JOIN expense_vendors v ON v.id = er.vendor_id
         LEFT JOIN branches b ON b.id = er.branch_id
         LEFT JOIN departments d ON d.id = er.department_id
         LEFT JOIN users u ON u.id = er.requested_by
         WHERE er.approval_status = 'approved'
           AND er.payment_status IN ('unpaid','partially_paid')
         ORDER BY er.approved_at DESC, er.created_at DESC LIMIT 200`
      )
    ).rows;
  },

  async processExpensePayment(payload, actor) {
    return withTransaction(async (client) => {
      const rq = (
        await client.query(
          `SELECT er.*, ec.name AS category_name, ec.budget_group
           FROM expense_requests er
           LEFT JOIN expense_categories ec ON ec.id = er.category_id
           WHERE er.id = $1 FOR UPDATE OF er`,
          [payload.expenseRequestId]
        )
      ).rows[0];

      if (!rq) throw ApiError.notFound('Expense request not found');
      if (rq.approval_status !== 'approved') {
        throw ApiError.conflict(`Only approved expense requests may be paid (current status: ${rq.approval_status})`, 'UNAPPROVED_EXPENSE_CANNOT_PAY');
      }
      if (rq.payment_status === 'paid') {
        throw ApiError.conflict('Expense request is already fully paid', 'EXPENSE_ALREADY_PAID');
      }

      const approvedPaise = toPaise(rq.approved_amount ?? rq.estimated_amount);
      const alreadyPaidPaise = toPaise(rq.paid_amount || 0);
      const remainingPaise = approvedPaise - alreadyPaidPaise;
      const payPaise = toPaise(payload.amount);

      if (payPaise > remainingPaise) {
        throw ApiError.badRequest(
          `Payment ₹${payload.amount} exceeds remaining approved balance ₹${fromPaise(remainingPaise)}. Submit an approval amendment first.`,
          'PAYMENT_EXCEEDS_APPROVED_AMOUNT'
        );
      }

      let regId = null;
      if (payload.paymentMethod === 'cash') {
        const reg = (
          await client.query(
            "SELECT * FROM cash_registers WHERE accountant_id = $1 AND status = 'open' ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
            [actor.id]
          )
        ).rows[0];
        if (!reg) {
          throw ApiError.conflict('Accountant must open a Cash Register session before paying cash expenses', 'NO_OPEN_CASH_REGISTER');
        }
        const availCashPaise =
          toPaise(reg.opening_balance) +
          toPaise(reg.cash_collected) -
          toPaise(reg.cash_refunded) -
          toPaise(reg.cash_handed_over) -
          toPaise(reg.cash_deposited) -
          toPaise(reg.cash_expenses_paid);

        if (payPaise > availCashPaise) {
          throw ApiError.conflict(`Insufficient cash in register (Available ₹${fromPaise(availCashPaise)}, Needed ₹${payload.amount})`, 'INSUFFICIENT_REGISTER_CASH');
        }

        regId = reg.id;
        const newCashExpPaid = fromPaise(toPaise(reg.cash_expenses_paid) + payPaise);
        const newExpected = fromPaise(availCashPaise - payPaise);
        await client.query('UPDATE cash_registers SET cash_expenses_paid = $2, expected_closing_cash = $3 WHERE id = $1', [reg.id, newCashExpPaid, newExpected]);
      } else if (!payload.transactionReference || payload.transactionReference.trim().length < 2) {
        throw ApiError.badRequest('Non-cash bank/UPI/cheque payments require a valid transaction/transfer reference', 'REFERENCE_REQUIRED');
      }

      const payNo = genNo('EXPAY');
      const vchNo = genNo('VCH');
      const newPaidAmt = fromPaise(alreadyPaidPaise + payPaise);
      const nextPayStatus = newPaidAmt >= fromPaise(approvedPaise) ? 'paid' : 'partially_paid';

      const payRow = (
        await client.query(
          `INSERT INTO expense_payments (
             payment_number, expense_request_id, vendor_id, vendor_invoice_id, cash_register_id,
             payee_name, amount, payment_method, payment_date, transaction_reference,
             proof_doc_url, status, remarks, paid_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9::date, CURRENT_DATE),$10,$11,'paid',$12,$13) RETURNING *`,
          [
            payNo, rq.id, rq.vendor_id || null, payload.vendorInvoiceId || null, regId,
            payload.payeeName, payload.amount, payload.paymentMethod, payload.paymentDate || null,
            payload.transactionReference || payNo, payload.proofDocUrl || null, payload.remarks || null, actor.id,
          ]
        )
      ).rows[0];

      await client.query('UPDATE expense_requests SET paid_amount = $2, payment_status = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [rq.id, newPaidAmt, nextPayStatus]);

      const college = (await client.query('SELECT * FROM college_settings LIMIT 1')).rows[0] || { college_name: 'College Portal' };
      const vchSnap = {
        collegeName: college.college_name,
        collegeLogoUrl: college.logo_url || null,
        voucherNumber: vchNo,
        paymentNumber: payNo,
        requestNumber: rq.request_number,
        title: rq.title,
        category: rq.category_name,
        payeeName: payload.payeeName,
        amount: payload.amount,
        paymentMethod: payload.paymentMethod,
        paymentDate: payRow.payment_date,
        transactionReference: payRow.transaction_reference,
        approvedBy: rq.approved_by,
        paidBy: actor.email || actor.id,
      };
      const voucher = (
        await client.query(
          `INSERT INTO expense_voucher_records (voucher_number, expense_payment_id, expense_request_id, amount, snapshot_data, issued_by)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
          [vchNo, payRow.id, rq.id, payload.amount, JSON.stringify(vchSnap), actor.id]
        )
      ).rows[0];

      // Sync canonical college_expenses + unified financial_transactions ledger (NEVER fee income!)
      await client.query(
        `INSERT INTO college_expenses (
           expense_title, category, amount, payment_mode, voucher_number, spent_by, approved_by,
           receipt_doc_url, expense_date, expense_request_id, expense_payment_id, vendor_id, branch_id, department_id, academic_year_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [
          rq.title, rq.category_name || 'Operational', payload.amount, payload.paymentMethod, vchNo, actor.id,
          rq.approved_by, payload.proofDocUrl || null, payRow.payment_date, rq.id, payRow.id,
          rq.vendor_id || null, rq.branch_id || null, rq.department_id || null, rq.academic_year_id || null,
        ]
      );

      await client.query(
        `INSERT INTO financial_transactions (transaction_number, transaction_type, amount, account_debited, account_credited, reference_id, actor_id, description)
         VALUES ($1,$2,$3,'OPERATING_EXPENSES',$4,$5,$6,$7)`,
        [
          genNo('FTX'),
          rq.expense_type === 'reimbursement' ? 'EXPENSE_REIMBURSEMENT' : 'COLLEGE_EXPENSE',
          payload.amount,
          payload.paymentMethod === 'cash' ? 'CASH_IN_HAND' : 'BANK_ACCOUNT',
          payRow.id,
          actor.id,
          `${rq.request_number} (${vchNo}) paid to ${payload.payeeName}`,
        ]
      );

      if (regId) {
        await client.query(
          `INSERT INTO accountant_activity_logs (accountant_id, action, target_type, target_id, amount, details)
           VALUES ($1,'CASH_EXPENSE_PAID','expense_payment',$2,$3,$4)`,
          [actor.id, payRow.id, payload.amount, JSON.stringify({ vchNo, requestNumber: rq.request_number })]
        );
      }

      await client.query(
        `INSERT INTO expense_activity_logs (entity_type, entity_id, action, actor_id, new_values)
         VALUES ('expense_payment', $1, 'PAYMENT_DISBURSED', $2, $3)`,
        [payRow.id, actor.id, JSON.stringify({ amount: payload.amount, method: payload.paymentMethod, vchNo, nextPayStatus })]
      );

      if (rq.requested_by) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
           VALUES ($1,$2,$3,'EXPENSE_PAID','/dashboard/chairman/expenses/ledger')`,
          [rq.requested_by, `Expense Paid (${vchNo})`, `₹${Number(payload.amount).toLocaleString('en-IN')} disbursed for "${rq.title}".`]
        );
      }

      invalidateExpenseCaches();
      return { payment: payRow, voucher, updatedPaymentStatus: nextPayStatus, totalPaidForRequest: newPaidAmt };
    });
  },

  async reverseExpensePayment(paymentId, { reason = 'Erroneous entry reversal' }, actor) {
    return withTransaction(async (client) => {
      const ep = (await client.query('SELECT * FROM expense_payments WHERE id = $1 FOR UPDATE', [paymentId])).rows[0];
      if (!ep) throw ApiError.notFound('Expense payment not found');
      if (ep.status === 'reversed') throw ApiError.conflict('Payment already reversed');

      await client.query("UPDATE expense_payments SET status = 'reversed', remarks = COALESCE(remarks,'') || ' | REVERSED: ' || $2 WHERE id = $1", [ep.id, reason]);
      const rq = (await client.query('SELECT * FROM expense_requests WHERE id = $1 FOR UPDATE', [ep.expense_request_id])).rows[0];
      const newPaid = Math.max(0, fromPaise(toPaise(rq.paid_amount) - toPaise(ep.amount)));
      await client.query("UPDATE expense_requests SET paid_amount = $2, payment_status = CASE WHEN $2 <= 0 THEN 'unpaid' ELSE 'partially_paid' END WHERE id = $1", [rq.id, newPaid]);

      if (ep.cash_register_id) {
        await client.query('UPDATE cash_registers SET cash_expenses_paid = GREATEST(0, cash_expenses_paid - $2) WHERE id = $1', [ep.cash_register_id, ep.amount]);
      }

      await client.query(
        `INSERT INTO financial_transactions (transaction_number, transaction_type, amount, account_debited, account_credited, reference_id, actor_id, description)
         VALUES ($1,'EXPENSE_REVERSAL',$2,$3,'OPERATING_EXPENSES',$4,$5,$6)`,
        [genNo('FTX'), ep.amount, ep.payment_method === 'cash' ? 'CASH_IN_HAND' : 'BANK_ACCOUNT', ep.id, actor.id, `Reversal of ${ep.payment_number}: ${reason}`]
      );
      invalidateExpenseCaches();
      return { reversedPaymentId: ep.id, reason };
    });
  },

  async listSalaryIntegration() {
    const [profiles, salaryExpenses] = await Promise.all([
      query(
        `SELECT fsp.*, fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, d.name AS department_name
         FROM faculty_salary_profiles fsp
         JOIN faculty_profiles fp ON fp.id = fsp.faculty_id
         LEFT JOIN departments d ON d.id = fp.department_id
         ORDER BY fp.first_name ASC`
      ),
      query(
        `SELECT ce.*, fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name
         FROM college_expenses ce
         JOIN faculty_profiles fp ON fp.id = ce.faculty_id
         WHERE ce.faculty_id IS NOT NULL ORDER BY ce.expense_date DESC LIMIT 100`
      ),
    ]);
    return { salaryProfiles: profiles.rows, salaryTransactions: salaryExpenses.rows };
  },

  async markReconciliation(payload, actor) {
    return withTransaction(async (client) => {
      const rec = (
        await client.query(
          `INSERT INTO expense_reconciliation_records (expense_payment_id, reconciliation_status, expected_amount, actual_amount, remarks, checked_by)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
          [payload.expensePaymentId, payload.reconciliationStatus, payload.expectedAmount ?? null, payload.actualAmount ?? null, payload.remarks || null, actor.id]
        )
      ).rows[0];
      if (payload.reconciliationStatus === 'reconciled') {
        await client.query("UPDATE expense_payments SET status = 'reconciled', reconciled_by = $2, reconciled_at = CURRENT_TIMESTAMP WHERE id = $1", [payload.expensePaymentId, actor.id]);
      }
      invalidateExpenseCaches();
      return rec;
    });
  },

  async generateReport(reportType = 'paid_expenses', filters = {}) {
    const df = filters.dateFrom || null;
    const dt = filters.dateTo || null;
    const bId = filters.branchId ? Number(filters.branchId) : null;
    const dId = filters.departmentId ? Number(filters.departmentId) : null;

    switch (reportType) {
      case 'category_wise':
        return (await query("SELECT COALESCE(ec.name,'Other') AS category, COUNT(ep.id)::int AS count, COALESCE(SUM(ep.amount),0)::numeric(14,2) AS total_amount FROM expense_payments ep JOIN expense_requests er ON er.id = ep.expense_request_id LEFT JOIN expense_categories ec ON ec.id = er.category_id WHERE ep.status <> 'reversed' GROUP BY 1 ORDER BY total_amount DESC")).rows;
      case 'branch_wise':
        return (await query("SELECT b.code AS branch_code, b.name AS branch_name, COALESCE(SUM(ep.amount),0)::numeric(14,2) AS total_paid FROM branches b LEFT JOIN expense_requests er ON er.branch_id = b.id LEFT JOIN expense_payments ep ON ep.expense_request_id = er.id AND ep.status <> 'reversed' WHERE b.is_deleted = FALSE GROUP BY b.id ORDER BY b.display_order ASC")).rows;
      case 'department_wise':
        return (await query("SELECT d.code AS dept_code, d.name AS department_name, COALESCE(SUM(ep.amount),0)::numeric(14,2) AS total_paid FROM departments d LEFT JOIN expense_requests er ON er.department_id = d.id LEFT JOIN expense_payments ep ON ep.expense_request_id = er.id AND ep.status <> 'reversed' GROUP BY d.id ORDER BY d.name ASC")).rows;
      case 'vendor_wise':
        return (await query("SELECT v.vendor_code, v.vendor_name, COUNT(ep.id)::int AS payments_count, COALESCE(SUM(ep.amount),0)::numeric(14,2) AS total_paid FROM expense_vendors v LEFT JOIN expense_payments ep ON ep.vendor_id = v.id AND ep.status <> 'reversed' GROUP BY v.id ORDER BY total_paid DESC")).rows;
      case 'pending_approvals':
        return (await query("SELECT request_number, title, estimated_amount, priority, approval_status, created_at FROM expense_requests WHERE approval_status IN ('pending_principal','pending_chairman') ORDER BY created_at DESC")).rows;
      case 'approved_unpaid':
        return (await query("SELECT request_number, title, approved_amount, paid_amount, payment_status, approved_at FROM expense_requests WHERE approval_status = 'approved' AND payment_status IN ('unpaid','partially_paid') ORDER BY approved_at DESC")).rows;
      case 'reconciliation':
        return (await query('SELECT err.*, ep.payment_number, ep.amount AS paid_amount FROM expense_reconciliation_records err LEFT JOIN expense_payments ep ON ep.id = err.expense_payment_id ORDER BY err.created_at DESC LIMIT 150')).rows;
      case 'vouchers':
        return (await query('SELECT voucher_number, amount, issued_at, snapshot_data FROM expense_voucher_records ORDER BY issued_at DESC LIMIT 150')).rows;
      default:
        return (await query("SELECT ep.payment_number, evr.voucher_number, er.request_number, er.title, ec.name AS category, ep.payee_name, ep.payment_method, ep.amount, ep.payment_date, ep.status FROM expense_payments ep JOIN expense_requests er ON er.id = ep.expense_request_id LEFT JOIN expense_categories ec ON ec.id = er.category_id LEFT JOIN expense_voucher_records evr ON evr.expense_payment_id = ep.id WHERE ($1::date IS NULL OR ep.payment_date >= $1::date) AND ($2::date IS NULL OR ep.payment_date <= $2::date) AND ($3::int IS NULL OR er.branch_id = $3) AND ($4::int IS NULL OR er.department_id = $4) ORDER BY ep.payment_date DESC, ep.created_at DESC LIMIT 250", [df, dt, bId, dId])).rows;
    }
  },
};
