import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ROLES } from '../../config/roles.js';
import { logLibraryAuditTx, recalculateBookCopyCountersTx } from './libraryCatalogOps.service.js';

async function dispatchLibraryNotificationTx(client, userId, title, message, link = '/dashboard/student/library') {
  if (!userId) return;
  await client.query(
    `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
     VALUES ($1, $2, $3, 'library', $4)`,
    [userId, title, message, link]
  );
}

async function resolveActivePolicyTx(client, memberCategory, branchId, bookCategoryId, locationId) {
  const res = await client.query(
    `SELECT *
     FROM library_circulation_policies
     WHERE member_category = $1
       AND is_active = TRUE
       AND (branch_id IS NULL OR branch_id = $2)
       AND (book_category_id IS NULL OR book_category_id = $3)
       AND (library_location_id IS NULL OR library_location_id = $4)
     ORDER BY
       (CASE WHEN branch_id IS NOT NULL THEN 4 ELSE 0 END +
        CASE WHEN book_category_id IS NOT NULL THEN 2 ELSE 0 END +
        CASE WHEN library_location_id IS NOT NULL THEN 1 ELSE 0 END) DESC,
       priority_order ASC
     LIMIT 1`,
    [memberCategory, branchId || null, bookCategoryId || null, locationId || null]
  );
  if (res.rows.length) return res.rows[0];
  return {
    id: null,
    code: 'DEFAULT-FALLBACK',
    max_books_allowed: memberCategory === 'faculty' ? 10 : 3,
    loan_duration_days: memberCategory === 'faculty' ? 30 : 14,
    max_renewals: 2,
    renewal_duration_days: 14,
    grace_period_days: 2,
    fine_amount_per_day: 2,
    max_fine_limit: 200,
    allow_reservations: true,
    allow_reference_borrowing: memberCategory === 'faculty',
    allow_self_renewal: true,
    suspension_on_overdue_days: 30,
  };
}

export const LibraryCirculationFinesService = {
  async listLoans(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.status) {
      params.push(filters.status);
      conds.push(`l.status = $${params.length}`);
    }
    if (filters.overdueOnly === 'true') {
      conds.push(`(l.status = 'overdue' OR (l.status = 'active' AND l.due_date < CURRENT_TIMESTAMP))`);
    }
    if (filters.membershipId) {
      params.push(filters.membershipId);
      conds.push(`l.membership_id = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search.trim()}%`);
      conds.push(`(l.loan_number ILIKE $${params.length} OR b.title ILIKE $${params.length} OR cp.accession_number ILIKE $${params.length} OR cp.barcode ILIKE $${params.length} OR u.email ILIKE $${params.length} OR COALESCE(sp.first_name, '') ILIKE $${params.length} OR COALESCE(fp.first_name, '') ILIKE $${params.length} OR m.member_number ILIKE $${params.length})`);
    }
    const res = await query(
      `SELECT l.*,
              b.title AS book_title, b.primary_author, b.isbn_13, b.call_number,
              cp.accession_number, cp.barcode, cp.shelf_location, cp.condition AS copy_condition,
              m.member_number, m.member_category, m.branch_id AS member_branch_id,
              COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS borrower_name,
              u.email AS borrower_email,
              sp.admission_number, fp.employee_code,
              GREATEST(0, EXTRACT(DAY FROM (COALESCE(l.returned_at, CURRENT_TIMESTAMP) - l.due_date))::int) AS computed_overdue_days,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'id', rn.id, 'previous_due_date', rn.previous_due_date, 'new_due_date', rn.new_due_date,
                  'renewal_channel', rn.renewal_channel, 'reason', rn.reason, 'created_at', rn.created_at
                ) ORDER BY rn.created_at ASC)
                FROM library_loan_renewals rn WHERE rn.loan_id = l.id
              ), '[]'::json) AS renewals
       FROM library_loans l
       JOIN library_books b ON b.id = l.book_id
       JOIN library_book_copies cp ON cp.id = l.copy_id
       JOIN library_memberships m ON m.id = l.membership_id
       JOIN users u ON u.id = l.user_id
       LEFT JOIN student_profiles sp ON sp.id = m.student_profile_id
       LEFT JOIN faculty_profiles fp ON fp.id = m.faculty_profile_id
       WHERE ${conds.join(' AND ')}
       ORDER BY l.issued_at DESC
       LIMIT 250`,
      params
    );
    return res.rows;
  },

  async issueBook(payload, actorId) {
    return withTransaction(async (client) => {
      // 1. Lock physical copy row FOR UPDATE to prevent concurrent double-issue race
      let copyRes;
      if (payload.copy_id) {
        copyRes = await client.query(`SELECT * FROM library_book_copies WHERE id = $1 AND is_deleted = FALSE FOR UPDATE`, [payload.copy_id]);
      } else if (payload.barcode) {
        copyRes = await client.query(`SELECT * FROM library_book_copies WHERE barcode = $1 AND is_deleted = FALSE FOR UPDATE`, [payload.barcode]);
      } else if (payload.accession_number) {
        copyRes = await client.query(`SELECT * FROM library_book_copies WHERE accession_number = $1 AND is_deleted = FALSE FOR UPDATE`, [payload.accession_number]);
      } else {
        throw new ApiError(400, 'copy_id, barcode, or accession_number is required.');
      }
      if (!copyRes.rows.length) throw new ApiError(404, 'Physical book copy not found.');
      const copy = copyRes.rows[0];

      if (!['available', 'reserved', 'reference_only'].includes(copy.status)) {
        throw new ApiError(409, `Physical copy ${copy.accession_number} is currently "${copy.status}" and cannot be issued.`);
      }

      const bookRes = await client.query(`SELECT * FROM library_books WHERE id = $1`, [copy.book_id]);
      if (!bookRes.rows.length) throw new ApiError(404, 'Book title record not found.');
      const book = bookRes.rows[0];
      if (book.is_archived) throw new ApiError(409, 'Archived books cannot be circulated.');

      // 2. Lock borrower membership FOR UPDATE
      let memRes;
      if (payload.membership_id) {
        memRes = await client.query(`SELECT * FROM library_memberships WHERE id = $1 FOR UPDATE`, [payload.membership_id]);
      } else if (payload.member_number) {
        memRes = await client.query(`SELECT * FROM library_memberships WHERE member_number = $1 FOR UPDATE`, [payload.member_number]);
      } else if (payload.user_id) {
        memRes = await client.query(`SELECT * FROM library_memberships WHERE user_id = $1 FOR UPDATE`, [payload.user_id]);
      } else {
        throw new ApiError(400, 'membership_id, member_number, or user_id is required.');
      }
      if (!memRes.rows.length) throw new ApiError(404, 'Library membership account not found for borrower.');
      const member = memRes.rows[0];

      if (member.status !== 'active') {
        throw new ApiError(403, `Library membership is "${member.status}" and cannot borrow books.`);
      }
      if (new Date(member.expiry_date) < new Date(new Date().toISOString().slice(0, 10))) {
        throw new ApiError(403, 'Library membership has expired. Renew membership before issuing books.');
      }

      const settingsRes = await client.query(`SELECT * FROM library_settings WHERE id = 1 LIMIT 1`);
      const settings = settingsRes.rows[0] || { allow_faculty_reference_loan: true, loan_number_prefix: 'LOAN' };

      const policy = await resolveActivePolicyTx(client, member.member_category, member.branch_id, book.category_id, copy.library_location_id);

      // Reference-only check
      if ((book.is_reference_only || copy.status === 'reference_only') && !payload.override_reference_only) {
        const facultyAllowed = member.member_category === 'faculty' && (policy.allow_reference_borrowing || settings.allow_faculty_reference_loan);
        if (!facultyAllowed) {
          throw new ApiError(403, 'This copy is marked Reference Only and cannot be issued for home borrowing.');
        }
      }

      // Check active loan limit cleanly from DB inside transaction
      const activeLoansRes = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM library_loans WHERE membership_id = $1 AND status IN ('active', 'overdue')`,
        [member.id]
      );
      const effectiveMaxBooks = Number(policy.max_books_allowed || member.max_books_allowed || 3);
      if (activeLoansRes.rows[0].cnt >= effectiveMaxBooks) {
        throw new ApiError(409, `Borrowing limit reached (${activeLoansRes.rows[0].cnt}/${effectiveMaxBooks} active books for ${member.member_category} policy).`);
      }

      // Check reservation hold priority
      let fulfilledReservationId = null;
      const holdRes = await client.query(
        `SELECT * FROM library_reservations
         WHERE book_id = $1
           AND status = 'available_for_collection'
           AND (assigned_copy_id IS NULL OR assigned_copy_id = $2)
         ORDER BY queue_position ASC, created_at ASC
         LIMIT 1 FOR UPDATE`,
        [book.id, copy.id]
      );
      if (holdRes.rows.length) {
        if (holdRes.rows[0].membership_id !== member.id) {
          throw new ApiError(409, `Copy is currently held for reservation ${holdRes.rows[0].reservation_number}.`);
        }
        fulfilledReservationId = holdRes.rows[0].id;
      } else if (copy.status === 'reserved') {
        throw new ApiError(409, `Physical copy ${copy.accession_number} is reserved for another member.`);
      }

      const loanNumber = `${settings.loan_number_prefix || 'LOAN'}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
      const dueDate = payload.due_date
        ? new Date(payload.due_date)
        : new Date(Date.now() + Number(policy.loan_duration_days || 14) * 86400000);

      const ayRes = await client.query(`SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1`);
      const ayId = member.academic_year_id || ayRes.rows[0]?.id || null;

      const loanIns = await client.query(
        `INSERT INTO library_loans (
           loan_number, copy_id, book_id, membership_id, user_id, policy_id, policy_snapshot,
           due_date, original_due_date, academic_year_id, branch_id, issued_by_user_id, status, notes
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $8, $9, $10, $11, 'active', $12)
         RETURNING *`,
        [
          loanNumber, copy.id, book.id, member.id, member.user_id, policy.id || null, JSON.stringify(policy),
          dueDate.toISOString(), ayId, member.branch_id || null, actorId || null, payload.notes || null,
        ]
      );
      const loan = loanIns.rows[0];

      await client.query(
        `UPDATE library_book_copies
         SET status = 'issued', last_issued_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [copy.id]
      );

      await client.query(
        `UPDATE library_memberships
         SET current_active_loans_count = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [member.id, activeLoansRes.rows[0].cnt + 1]
      );

      if (fulfilledReservationId) {
        await client.query(
          `UPDATE library_reservations
           SET status = 'collected', fulfilled_loan_id = $2, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [fulfilledReservationId, loan.id]
        );
      }

      await client.query(
        `INSERT INTO library_inventory_history (copy_id, previous_status, new_status, change_reason, changed_by)
         VALUES ($1, $2, 'issued', $3, $4)`,
        [copy.id, copy.status, `Issued on loan ${loanNumber} to ${member.member_number}`, actorId || null]
      );

      await recalculateBookCopyCountersTx(client, book.id);
      await dispatchLibraryNotificationTx(
        client,
        member.user_id,
        `Book Issued: ${book.title}`,
        `Copy ${copy.accession_number} issued under loan ${loanNumber}. Due date: ${dueDate.toISOString().slice(0, 10)}.`
      );
      await logLibraryAuditTx(client, actorId, 'ISSUE_BOOK', 'library_loan', loan.id, {
        loan_number: loanNumber,
        copy_id: copy.id,
        accession_number: copy.accession_number,
        member_number: member.member_number,
      });
      return loan;
    });
  },

  async returnBook(payload, actorId) {
    return withTransaction(async (client) => {
      let loanRes;
      if (payload.loan_id) {
        loanRes = await client.query(`SELECT * FROM library_loans WHERE id = $1 FOR UPDATE`, [payload.loan_id]);
      } else if (payload.copy_id) {
        loanRes = await client.query(
          `SELECT * FROM library_loans WHERE copy_id = $1 AND status IN ('active', 'overdue') ORDER BY issued_at DESC LIMIT 1 FOR UPDATE`,
          [payload.copy_id]
        );
      } else if (payload.barcode) {
        loanRes = await client.query(
          `SELECT l.* FROM library_loans l
           JOIN library_book_copies cp ON cp.id = l.copy_id
           WHERE cp.barcode = $1 AND l.status IN ('active', 'overdue')
           ORDER BY l.issued_at DESC LIMIT 1 FOR UPDATE`,
          [payload.barcode]
        );
      } else {
        throw new ApiError(400, 'loan_id, copy_id, or barcode is required.');
      }

      if (!loanRes.rows.length) throw new ApiError(404, 'Active loan not found for return.');
      const loan = loanRes.rows[0];
      if (!['active', 'overdue'].includes(loan.status)) {
        throw new ApiError(409, `Loan ${loan.loan_number} is already "${loan.status}".`);
      }

      const copyRes = await client.query(`SELECT * FROM library_book_copies WHERE id = $1 FOR UPDATE`, [loan.copy_id]);
      const copy = copyRes.rows[0];
      const memberRes = await client.query(`SELECT * FROM library_memberships WHERE id = $1 FOR UPDATE`, [loan.membership_id]);
      const member = memberRes.rows[0];
      const bookRes = await client.query(`SELECT * FROM library_books WHERE id = $1`, [loan.book_id]);
      const book = bookRes.rows[0];

      // Calculate overdue fine
      const policy = loan.policy_snapshot || {};
      const graceDays = Number(policy.grace_period_days || 0);
      const ratePerDay = Number(policy.fine_amount_per_day || 0);
      const maxFineLimit = Number(policy.max_fine_limit || 500);
      const diffMs = Date.now() - new Date(loan.due_date).getTime();
      const rawOverdueDays = Math.max(0, Math.floor(diffMs / 86400000));
      const chargeableDays = Math.max(0, rawOverdueDays - graceDays);
      let overdueFine = payload.waive_overdue_fine ? 0 : Math.min(maxFineLimit, chargeableDays * ratePerDay);

      const isLost = payload.return_condition === 'Lost';
      const isDamaged = ['Minor Damage', 'Major Damage', 'Missing Pages', 'Water Damage'].includes(payload.return_condition);
      const damageCost = Number(payload.assessed_damage_cost || 0);

      let nextCopyStatus = book.is_reference_only ? 'reference_only' : 'available';
      if (isLost) nextCopyStatus = 'lost';
      else if (['Major Damage', 'Missing Pages', 'Water Damage'].includes(payload.return_condition)) nextCopyStatus = 'damaged';

      const finalLoanStatus = isLost ? 'lost' : (isDamaged && nextCopyStatus === 'damaged') ? 'damaged' : 'returned';

      const updLoan = await client.query(
        `UPDATE library_loans
         SET status = $2,
             returned_at = CURRENT_TIMESTAMP,
             received_by_user_id = $3,
             return_condition = $4,
             overdue_days = $5,
             fine_accrued = $6,
             return_remarks = $7,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [
          loan.id, finalLoanStatus, actorId || null, payload.return_condition || 'Good Condition',
          rawOverdueDays, overdueFine + damageCost, payload.return_remarks || null,
        ]
      );

      // Recompute member active loans
      const remRes = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM library_loans WHERE membership_id = $1 AND status IN ('active', 'overdue')`,
        [member.id]
      );
      await client.query(
        `UPDATE library_memberships SET current_active_loans_count = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [member.id, remRes.rows[0].cnt]
      );

      // Link fee_account_id if student has active fee account
      let feeAccountId = null;
      if (member.student_profile_id) {
        const feeAccRes = await client.query(
          `SELECT id FROM student_fee_accounts WHERE student_id = $1 ORDER BY created_at DESC LIMIT 1`,
          [member.student_profile_id]
        );
        feeAccountId = feeAccRes.rows[0]?.id || null;
      }

      const generatedFines = [];
      if (overdueFine > 0) {
        // Check if overdue fine already exists for this loan
        const existingFine = await client.query(
          `SELECT id FROM library_fines WHERE loan_id = $1 AND fine_reason = 'Overdue Book Return' LIMIT 1`,
          [loan.id]
        );
        if (!existingFine.rows.length) {
          const fineRef = `LIB-FIN-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
          const fRes = await client.query(
            `INSERT INTO library_fines (
               fine_reference, loan_id, membership_id, user_id, copy_id, fee_account_id,
               student_profile_id, faculty_profile_id, fine_reason, overdue_days, rate_applied,
               calculated_amount, balance_amount, status
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Overdue Book Return', $9, $10, $11, $11, 'unpaid')
             RETURNING *`,
            [
              fineRef, loan.id, member.id, member.user_id, copy.id, feeAccountId,
              member.student_profile_id, member.faculty_profile_id,
              chargeableDays, ratePerDay, overdueFine,
            ]
          );
          generatedFines.push(fRes.rows[0]);
        }
      }

      if (isLost || isDamaged) {
        const incNumber = `INC-${Date.now().toString(36).toUpperCase()}`;
        await client.query(
          `INSERT INTO library_resource_incidents (
             incident_number, copy_id, membership_id, incident_category, reported_by_user_id,
             description, assessed_cost, status, resolution
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            incNumber, copy.id, member.id, isLost ? 'Lost by member' : 'Damaged by member',
            actorId || null, payload.damage_notes || `Reported during return (${payload.return_condition})`,
            damageCost, damageCost > 0 ? 'fine_assessed' : 'under_investigation',
            `Loan ${loan.loan_number} return condition: ${payload.return_condition}`,
          ]
        );
        if (damageCost > 0) {
          const fineRef = `LIB-FIN-${Date.now().toString(36).toUpperCase()}-D${Math.floor(10 + Math.random() * 89)}`;
          const fRes = await client.query(
            `INSERT INTO library_fines (
               fine_reference, loan_id, membership_id, user_id, copy_id, fee_account_id,
               student_profile_id, faculty_profile_id, fine_reason, calculated_amount, balance_amount, status, notes
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10, 'unpaid', $11)
             RETURNING *`,
            [
              fineRef, loan.id, member.id, member.user_id, copy.id, feeAccountId,
              member.student_profile_id, member.faculty_profile_id,
              isLost ? 'Lost Book Replacement' : 'Damage Assessment',
              damageCost, payload.damage_notes || payload.return_condition,
            ]
          );
          generatedFines.push(fRes.rows[0]);
        }
      }

      // Advance reservation queue cleanly if copy returns available
      let assignedReservation = null;
      if (nextCopyStatus === 'available') {
        const nextWait = await client.query(
          `SELECT * FROM library_reservations
           WHERE book_id = $1 AND status IN ('requested', 'queued')
           ORDER BY priority_score DESC, queue_position ASC, created_at ASC
           LIMIT 1 FOR UPDATE`,
          [book.id]
        );
        if (nextWait.rows.length) {
          nextCopyStatus = 'reserved';
          const holdHours = Number(nextWait.rows[0].hold_hours || 48);
          const deadline = new Date(Date.now() + holdHours * 3600000);
          const updRes = await client.query(
            `UPDATE library_reservations
             SET status = 'available_for_collection',
                 assigned_copy_id = $2,
                 collection_deadline = $3,
                 notified_at = CURRENT_TIMESTAMP,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING *`,
            [nextWait.rows[0].id, copy.id, deadline.toISOString()]
          );
          assignedReservation = updRes.rows[0];
          await dispatchLibraryNotificationTx(
            client,
            assignedReservation.user_id,
            `Reserved Book Available: ${book.title}`,
            `Copy ${copy.accession_number} is now held for reservation ${assignedReservation.reservation_number} until ${deadline.toISOString().slice(0, 16).replace('T', ' ')}.`
          );
        }
      }

      await client.query(
        `UPDATE library_book_copies
         SET status = $2,
             condition = $3,
             damage_notes = COALESCE($4, damage_notes),
             last_returned_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [copy.id, nextCopyStatus, payload.return_condition || copy.condition, payload.damage_notes || null]
      );

      await client.query(
        `INSERT INTO library_inventory_history (copy_id, previous_status, new_status, previous_condition, new_condition, change_reason, changed_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [copy.id, copy.status, nextCopyStatus, copy.condition, payload.return_condition || copy.condition, `Returned from loan ${loan.loan_number}`, actorId || null]
      );

      await recalculateBookCopyCountersTx(client, book.id);
      await logLibraryAuditTx(client, actorId, 'RETURN_BOOK', 'library_loan', loan.id, {
        loan_number: loan.loan_number,
        return_condition: payload.return_condition,
        fines_created: generatedFines.length,
        assigned_reservation_id: assignedReservation?.id || null,
      });

      return { loan: updLoan.rows[0], fines: generatedFines, assigned_reservation: assignedReservation };
    });
  },

  async renewBook(payload, actor) {
    return withTransaction(async (client) => {
      const loanRes = await client.query(`SELECT * FROM library_loans WHERE id = $1 FOR UPDATE`, [payload.loan_id]);
      if (!loanRes.rows.length) throw new ApiError(404, 'Loan record not found.');
      const loan = loanRes.rows[0];
      if (!['active', 'overdue'].includes(loan.status)) {
        throw new ApiError(409, 'Only active loans can be renewed.');
      }

      const isSelf = [ROLES.STUDENT, ROLES.FACULTY].includes(actor?.role);
      if (isSelf && loan.user_id !== actor.id) {
        throw new ApiError(403, 'You can only renew your own issued books.');
      }

      const policy = loan.policy_snapshot || {};
      const settingsRes = await client.query(`SELECT * FROM library_settings WHERE id = 1 LIMIT 1`);
      const settings = settingsRes.rows[0] || { allow_student_self_renewal: true };
      if (actor?.role === ROLES.STUDENT && (!settings.allow_student_self_renewal || policy.allow_self_renewal === false)) {
        throw new ApiError(403, 'Student self-renewal is currently disabled by library policy.');
      }

      const maxRenewals = Number(policy.max_renewals ?? 2);
      if (Number(loan.renewal_count || 0) >= maxRenewals) {
        throw new ApiError(409, `Maximum renewal limit reached (${loan.renewal_count}/${maxRenewals}).`);
      }

      const waitingRes = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM library_reservations
         WHERE book_id = $1 AND status IN ('requested', 'queued', 'available_for_collection') AND user_id <> $2`,
        [loan.book_id, loan.user_id]
      );
      if (waitingRes.rows[0].cnt > 0) {
        throw new ApiError(409, 'Renewal blocked because other members have active reservations waiting for this title.');
      }

      const days = Number(payload.renewal_days || policy.renewal_duration_days || 14);
      const prevDue = new Date(loan.due_date);
      const baseTime = Math.max(Date.now(), prevDue.getTime());
      const newDue = new Date(baseTime + days * 86400000);

      await client.query(
        `INSERT INTO library_loan_renewals (loan_id, previous_due_date, new_due_date, renewed_by_user_id, renewal_channel, reason)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [loan.id, prevDue.toISOString(), newDue.toISOString(), actor?.id || null, isSelf ? 'portal' : 'librarian_desk', payload.reason || 'Extension granted']
      );

      const upd = await client.query(
        `UPDATE library_loans
         SET due_date = $2,
             renewal_count = renewal_count + 1,
             last_renewed_at = CURRENT_TIMESTAMP,
             status = 'active',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [loan.id, newDue.toISOString()]
      );

      await logLibraryAuditTx(client, actor?.id, 'RENEW_BOOK', 'library_loan', loan.id, {
        previous_due_date: prevDue.toISOString(),
        new_due_date: newDue.toISOString(),
        renewal_count: upd.rows[0].renewal_count,
      });
      return upd.rows[0];
    });
  },

  async runOverdueScan(actorId) {
    return withTransaction(async (client) => {
      const settingsRes = await client.query(`SELECT * FROM library_settings WHERE id = 1 LIMIT 1`);
      const settings = settingsRes.rows[0] || { auto_overdue_suspension_days: 30 };

      const loansRes = await client.query(
        `SELECT l.*, b.title AS book_title, cp.accession_number
         FROM library_loans l
         JOIN library_books b ON b.id = l.book_id
         JOIN library_book_copies cp ON cp.id = l.copy_id
         WHERE l.status IN ('active', 'overdue')
           AND l.due_date < CURRENT_TIMESTAMP
         FOR UPDATE OF l`
      );

      let markedCount = 0;
      let finesUpdated = 0;
      let suspendedMembers = 0;

      for (const loan of loansRes.rows) {
        const policy = loan.policy_snapshot || {};
        const graceDays = Number(policy.grace_period_days || 0);
        const ratePerDay = Number(policy.fine_amount_per_day || 2);
        const maxFine = Number(policy.max_fine_limit || 200);
        const rawDays = Math.max(1, Math.floor((Date.now() - new Date(loan.due_date).getTime()) / 86400000));
        const chargeable = Math.max(0, rawDays - graceDays);
        const fineAmt = Math.min(maxFine, chargeable * ratePerDay);

        await client.query(
          `UPDATE library_loans
           SET status = 'overdue',
               overdue_days = $2,
               overdue_marked_at = COALESCE(overdue_marked_at, CURRENT_TIMESTAMP),
               fine_accrued = $3,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [loan.id, rawDays, fineAmt]
        );
        markedCount++;

        if (fineAmt > 0) {
          const exFine = await client.query(
            `SELECT * FROM library_fines WHERE loan_id = $1 AND fine_reason = 'Overdue Book Return' LIMIT 1 FOR UPDATE`,
            [loan.id]
          );
          if (exFine.rows.length) {
            const ef = exFine.rows[0];
            if (['unpaid', 'partially_paid'].includes(ef.status)) {
              const newBal = Math.max(0, fineAmt - Number(ef.waived_amount || 0) - Number(ef.paid_amount || 0));
              await client.query(
                `UPDATE library_fines
                 SET overdue_days = $2, calculated_amount = $3, balance_amount = $4, updated_at = CURRENT_TIMESTAMP
                 WHERE id = $1`,
                [ef.id, chargeable, fineAmt, newBal]
              );
              finesUpdated++;
            }
          } else {
            const memRes = await client.query(`SELECT student_profile_id, faculty_profile_id FROM library_memberships WHERE id = $1`, [loan.membership_id]);
            const mem = memRes.rows[0] || {};
            let feeAccId = null;
            if (mem.student_profile_id) {
              const fa = await client.query(`SELECT id FROM student_fee_accounts WHERE student_id = $1 ORDER BY created_at DESC LIMIT 1`, [mem.student_profile_id]);
              feeAccId = fa.rows[0]?.id || null;
            }
            const fineRef = `LIB-FIN-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
            await client.query(
              `INSERT INTO library_fines (
                 fine_reference, loan_id, membership_id, user_id, copy_id, fee_account_id,
                 student_profile_id, faculty_profile_id, fine_reason, overdue_days, rate_applied,
                 calculated_amount, balance_amount, status
               ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Overdue Book Return', $9, $10, $11, $11, 'unpaid')`,
              [
                fineRef, loan.id, loan.membership_id, loan.user_id, loan.copy_id, feeAccId,
                mem.student_profile_id || null, mem.faculty_profile_id || null,
                chargeable, ratePerDay, fineAmt,
              ]
            );
            finesUpdated++;
          }
        }

        const suspThreshold = Number(policy.suspension_on_overdue_days || settings.auto_overdue_suspension_days || 30);
        if (rawDays >= suspThreshold) {
          const sRes = await client.query(
            `UPDATE library_memberships
             SET status = 'suspended',
                 suspension_reason = COALESCE(suspension_reason, 'Auto-suspended: overdue loan exceeded ' || $2 || ' days'),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 AND status = 'active'
             RETURNING id`,
            [loan.membership_id, suspThreshold]
          );
          if (sRes.rows.length) suspendedMembers++;
        }

        await dispatchLibraryNotificationTx(
          client,
          loan.user_id,
          `Overdue Reminder: ${loan.book_title}`,
          `Loan ${loan.loan_number} (${loan.accession_number}) is overdue by ${rawDays} day(s). Accrued fine: ₹${fineAmt.toFixed(2)}.`
        );
      }

      await logLibraryAuditTx(client, actorId, 'RUN_OVERDUE_SCAN', 'library_loans', 'batch', {
        marked_overdue: markedCount,
        fines_created_or_updated: finesUpdated,
        members_auto_suspended: suspendedMembers,
      });

      return { marked_overdue: markedCount, fines_created_or_updated: finesUpdated, members_auto_suspended: suspendedMembers };
    });
  },

  async listReservations(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.status) {
      params.push(filters.status);
      conds.push(`r.status = $${params.length}`);
    }
    if (filters.bookId) {
      params.push(filters.bookId);
      conds.push(`r.book_id = $${params.length}`);
    }
    if (filters.userId) {
      params.push(filters.userId);
      conds.push(`r.user_id = $${params.length}`);
    }
    const res = await query(
      `SELECT r.*, b.title AS book_title, b.primary_author, b.available_copies,
              cp.accession_number AS assigned_accession, l.name AS preferred_location_name,
              m.member_number,
              COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS member_name
       FROM library_reservations r
       JOIN library_books b ON b.id = r.book_id
       JOIN library_memberships m ON m.id = r.membership_id
       JOIN users u ON u.id = r.user_id
       LEFT JOIN student_profiles sp ON sp.id = m.student_profile_id
       LEFT JOIN faculty_profiles fp ON fp.id = m.faculty_profile_id
       LEFT JOIN library_book_copies cp ON cp.id = r.assigned_copy_id
       LEFT JOIN libraries l ON l.id = r.preferred_location_id
       WHERE ${conds.join(' AND ')}
       ORDER BY CASE WHEN r.status = 'available_for_collection' THEN 0 ELSE 1 END, r.queue_position ASC, r.created_at ASC
       LIMIT 200`,
      params
    );
    return res.rows;
  },

  async createReservation(payload, actor) {
    return withTransaction(async (client) => {
      let memberRes;
      if (payload.membership_id) {
        memberRes = await client.query(`SELECT * FROM library_memberships WHERE id = $1 FOR UPDATE`, [payload.membership_id]);
      } else {
        memberRes = await client.query(`SELECT * FROM library_memberships WHERE user_id = $1 FOR UPDATE`, [actor.id]);
      }
      if (!memberRes.rows.length) throw new ApiError(404, 'Active library membership is required to reserve books.');
      const member = memberRes.rows[0];
      if (member.status !== 'active') throw new ApiError(403, 'Membership is not active.');

      const dupRes = await client.query(
        `SELECT id FROM library_reservations
         WHERE book_id = $1 AND membership_id = $2 AND status IN ('requested', 'queued', 'available_for_collection')`,
        [payload.book_id, member.id]
      );
      if (dupRes.rows.length) throw new ApiError(409, 'You already have an active reservation for this title.');

      const maxQ = await client.query(
        `SELECT COALESCE(MAX(queue_position), 0)::int AS max_pos
         FROM library_reservations WHERE book_id = $1 AND status IN ('requested', 'queued', 'available_for_collection')`,
        [payload.book_id]
      );
      const nextPos = (maxQ.rows[0]?.max_pos || 0) + 1;
      const resNumber = `RES-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;

      const ins = await client.query(
        `INSERT INTO library_reservations (
           reservation_number, book_id, membership_id, user_id, preferred_location_id,
           queue_position, status, hold_hours
         ) VALUES ($1, $2, $3, $4, $5, $6, 'queued', $7)
         RETURNING *`,
        [resNumber, payload.book_id, member.id, member.user_id, payload.preferred_location_id || null, nextPos, payload.hold_hours || 48]
      );

      await logLibraryAuditTx(client, actor?.id, 'CREATE_RESERVATION', 'library_reservation', ins.rows[0].id, {
        reservation_number: resNumber,
        queue_position: nextPos,
      });
      return ins.rows[0];
    });
  },

  async cancelReservation(reservationId, actor, reason = 'Cancelled by member') {
    return withTransaction(async (client) => {
      const res = await client.query(`SELECT * FROM library_reservations WHERE id = $1 FOR UPDATE`, [reservationId]);
      if (!res.rows.length) throw new ApiError(404, 'Reservation not found.');
      const r = res.rows[0];

      const isSelf = [ROLES.STUDENT, ROLES.FACULTY, ROLES.PARENT].includes(actor?.role);
      if (isSelf && r.user_id !== actor.id) {
        throw new ApiError(403, 'You can only cancel your own reservation.');
      }

      if (r.assigned_copy_id) {
        await client.query(`UPDATE library_book_copies SET status = 'available', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status = 'reserved'`, [r.assigned_copy_id]);
        await recalculateBookCopyCountersTx(client, r.book_id);
      }

      const upd = await client.query(
        `UPDATE library_reservations
         SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP, cancellation_reason = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [reservationId, reason]
      );
      await logLibraryAuditTx(client, actor?.id, 'CANCEL_RESERVATION', 'library_reservation', reservationId, { reason });
      return upd.rows[0];
    });
  },

  async listIncidents() {
    const res = await query(`
      SELECT i.*, cp.accession_number, cp.barcode, b.title AS book_title,
             m.member_number,
             COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS member_name,
             ru.email AS reported_by_name
      FROM library_resource_incidents i
      JOIN library_book_copies cp ON cp.id = i.copy_id
      JOIN library_books b ON b.id = cp.book_id
      LEFT JOIN library_memberships m ON m.id = i.membership_id
      LEFT JOIN student_profiles sp ON sp.id = m.student_profile_id
      LEFT JOIN faculty_profiles fp ON fp.id = m.faculty_profile_id
      LEFT JOIN users u ON u.id = m.user_id
      LEFT JOIN users ru ON ru.id = i.reported_by_user_id
      ORDER BY i.created_at DESC
      LIMIT 150
    `);
    return res.rows;
  },

  async reportIncident(payload, actorId) {
    return withTransaction(async (client) => {
      const cpRes = await client.query(`SELECT * FROM library_book_copies WHERE id = $1 FOR UPDATE`, [payload.copy_id]);
      if (!cpRes.rows.length) throw new ApiError(404, 'Physical copy not found.');
      const copy = cpRes.rows[0];

      const isLost = payload.incident_category.toLowerCase().includes('lost') || payload.incident_category.toLowerCase().includes('missing');
      const newCopyStatus = isLost ? 'lost' : 'damaged';

      const incNo = `INC-${Date.now().toString(36).toUpperCase()}`;
      const ins = await client.query(
        `INSERT INTO library_resource_incidents (
           incident_number, copy_id, membership_id, incident_category, reported_by_user_id,
           description, assessed_cost, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          incNo, copy.id, payload.membership_id || null, payload.incident_category,
          actorId || null, payload.description, Number(payload.assessed_cost || 0),
          payload.resolution_action || 'fine_assessed',
        ]
      );

      await client.query(
        `UPDATE library_book_copies
         SET status = $2, condition = $3, damage_notes = $4, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [copy.id, newCopyStatus, isLost ? 'Lost' : 'Major Damage', payload.description]
      );

      await client.query(
        `INSERT INTO library_inventory_history (copy_id, previous_status, new_status, previous_condition, new_condition, change_reason, changed_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [copy.id, copy.status, newCopyStatus, copy.condition, isLost ? 'Lost' : 'Major Damage', `Incident ${incNo}: ${payload.incident_category}`, actorId || null]
      );

      if (payload.loan_id) {
        await client.query(`UPDATE library_loans SET status = $2, returned_at = COALESCE(returned_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [payload.loan_id, newCopyStatus]);
      }

      if (payload.membership_id && Number(payload.assessed_cost || 0) > 0) {
        const memRes = await client.query(`SELECT * FROM library_memberships WHERE id = $1`, [payload.membership_id]);
        if (memRes.rows.length) {
          const m = memRes.rows[0];
          const fineRef = `LIB-FIN-${Date.now().toString(36).toUpperCase()}`;
          await client.query(
            `INSERT INTO library_fines (
               fine_reference, loan_id, membership_id, user_id, copy_id, student_profile_id, faculty_profile_id,
               fine_reason, calculated_amount, balance_amount, status, notes
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9, 'unpaid', $10)`,
            [
              fineRef, payload.loan_id || null, m.id, m.user_id, copy.id, m.student_profile_id, m.faculty_profile_id,
              isLost ? 'Lost Book Replacement' : 'Damage Assessment', Number(payload.assessed_cost), payload.description,
            ]
          );
        }
      }

      await recalculateBookCopyCountersTx(client, copy.book_id);
      await logLibraryAuditTx(client, actorId, 'REPORT_INCIDENT', 'library_resource_incident', ins.rows[0].id, {
        incident_number: incNo,
        copy_id: copy.id,
        category: payload.incident_category,
      });
      return ins.rows[0];
    });
  },

  async listFines(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.status) {
      params.push(filters.status);
      conds.push(`f.status = $${params.length}`);
    }
    if (filters.userId) {
      params.push(filters.userId);
      conds.push(`f.user_id = $${params.length}`);
    }
    const res = await query(
      `SELECT f.*,
              m.member_number, m.member_category,
              COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS member_name,
              u.email AS member_email,
              sp.admission_number, fp.employee_code,
              cp.accession_number, cp.barcode,
              b.title AS book_title, ln.loan_number,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'id', fp2.id, 'receipt_number', fp2.receipt_number, 'amount_paid', fp2.amount_paid,
                  'payment_method', fp2.payment_method, 'payment_date', fp2.payment_date
                ) ORDER BY fp2.payment_date DESC)
                FROM library_fine_payments fp2 WHERE fp2.fine_id = f.id
              ), '[]'::json) AS payments,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'id', w.id, 'waive_amount', w.waive_amount, 'reason', w.reason, 'status', w.status, 'created_at', w.created_at
                ) ORDER BY w.created_at DESC)
                FROM library_fine_waiver_requests w WHERE w.fine_id = f.id
              ), '[]'::json) AS waiver_requests
       FROM library_fines f
       JOIN library_memberships m ON m.id = f.membership_id
       JOIN users u ON u.id = f.user_id
       LEFT JOIN student_profiles sp ON sp.id = m.student_profile_id
       LEFT JOIN faculty_profiles fp ON fp.id = m.faculty_profile_id
       LEFT JOIN library_book_copies cp ON cp.id = f.copy_id
       LEFT JOIN library_books b ON b.id = cp.book_id
       LEFT JOIN library_loans ln ON ln.id = f.loan_id
       WHERE ${conds.join(' AND ')}
       ORDER BY f.created_at DESC
       LIMIT 250`,
      params
    );
    return res.rows;
  },

  async recordFinePayment(payload, actor) {
    return withTransaction(async (client) => {
      const fRes = await client.query(`SELECT * FROM library_fines WHERE id = $1 FOR UPDATE`, [payload.fine_id]);
      if (!fRes.rows.length) throw new ApiError(404, 'Library fine record not found.');
      const fine = fRes.rows[0];
      if (['paid', 'waived'].includes(fine.status)) {
        throw new ApiError(409, `Fine ${fine.fine_reference} is already "${fine.status}".`);
      }

      const amt = Number(payload.amount_paid);
      const balance = Number(fine.balance_amount);
      if (amt > balance + 0.01) {
        throw new ApiError(400, `Payment amount (${amt}) exceeds remaining balance (${balance}).`);
      }

      const receiptNo = `LIB-RCP-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const pRes = await client.query(
        `INSERT INTO library_fine_payments (
           receipt_number, fine_id, membership_id, amount_paid, payment_method,
           transaction_reference, collected_by_user_id, notes
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          receiptNo, fine.id, fine.membership_id, amt, payload.payment_method,
          payload.transaction_reference || null, actor?.id || null, payload.notes || null,
        ]
      );

      const newPaid = Number(fine.paid_amount || 0) + amt;
      const newBalance = Math.max(0, Number((balance - amt).toFixed(2)));
      const newStatus = newBalance <= 0.01 ? 'paid' : 'partially_paid';
      const isAccountantActor = [ROLES.ACCOUNTANT, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL].includes(actor?.role);

      const updFine = await client.query(
        `UPDATE library_fines
         SET paid_amount = $2,
             balance_amount = $3,
             status = $4,
             accountant_reconciled = CASE WHEN $5 THEN TRUE ELSE accountant_reconciled END,
             accountant_reconciled_by = CASE WHEN $5 THEN $6 ELSE accountant_reconciled_by END,
             accountant_reconciled_at = CASE WHEN $5 THEN CURRENT_TIMESTAMP ELSE accountant_reconciled_at END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [fine.id, newPaid, newBalance, newStatus, isAccountantActor, actor?.id || null]
      );

      await dispatchLibraryNotificationTx(
        client,
        fine.user_id,
        `Library Fine Receipt ${receiptNo}`,
        `Received ₹${amt.toFixed(2)} for fine ${fine.fine_reference}. Remaining balance: ₹${newBalance.toFixed(2)}.`
      );
      await logLibraryAuditTx(client, actor?.id, 'RECORD_FINE_PAYMENT', 'library_fine', fine.id, {
        receipt_number: receiptNo,
        amount_paid: amt,
        payment_method: payload.payment_method,
      });

      return { payment: pRes.rows[0], fine: updFine.rows[0] };
    });
  },

  async reconcileFine(fineId, actor) {
    return withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE library_fines
         SET accountant_reconciled = TRUE,
             accountant_reconciled_by = $2,
             accountant_reconciled_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [fineId, actor?.id || null]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Fine record not found.');
      await logLibraryAuditTx(client, actor?.id, 'RECONCILE_LIBRARY_FINE', 'library_fine', fineId, {
        reconciled_by: actor?.id,
      });
      return upd.rows[0];
    });
  },

  async requestFineWaiver(payload, actorId) {
    return withTransaction(async (client) => {
      const fRes = await client.query(`SELECT * FROM library_fines WHERE id = $1 FOR UPDATE`, [payload.fine_id]);
      if (!fRes.rows.length) throw new ApiError(404, 'Fine record not found.');
      const fine = fRes.rows[0];
      if (Number(payload.waive_amount) > Number(fine.balance_amount)) {
        throw new ApiError(400, 'Waiver request cannot exceed remaining fine balance.');
      }
      const ins = await client.query(
        `INSERT INTO library_fine_waiver_requests (fine_id, membership_id, requested_by_user_id, waive_amount, reason)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [fine.id, fine.membership_id, actorId || null, payload.waive_amount, payload.reason]
      );
      await logLibraryAuditTx(client, actorId, 'REQUEST_FINE_WAIVER', 'library_fine', fine.id, payload);
      return ins.rows[0];
    });
  },

  async decideFineWaiver(waiverId, payload, actorId) {
    return withTransaction(async (client) => {
      const wRes = await client.query(`SELECT * FROM library_fine_waiver_requests WHERE id = $1 FOR UPDATE`, [waiverId]);
      if (!wRes.rows.length) throw new ApiError(404, 'Fine waiver request not found.');
      const waiver = wRes.rows[0];
      if (waiver.status !== 'pending') throw new ApiError(409, 'Waiver request already processed.');

      const updWaiver = await client.query(
        `UPDATE library_fine_waiver_requests
         SET status = $2, reviewed_by_user_id = $3, reviewed_at = CURRENT_TIMESTAMP, review_notes = $4
         WHERE id = $1
         RETURNING *`,
        [waiverId, payload.decision, actorId || null, payload.review_notes || null]
      );

      if (payload.decision === 'approved') {
        const fRes = await client.query(`SELECT * FROM library_fines WHERE id = $1 FOR UPDATE`, [waiver.fine_id]);
        const fine = fRes.rows[0];
        const waiveAmt = Math.min(Number(waiver.waive_amount), Number(fine.balance_amount));
        const newWaived = Number(fine.waived_amount || 0) + waiveAmt;
        const newBalance = Math.max(0, Number((Number(fine.balance_amount) - waiveAmt).toFixed(2)));
        const newStatus = newBalance <= 0.01 ? 'waived' : fine.paid_amount > 0 ? 'partially_paid' : 'unpaid';

        await client.query(
          `UPDATE library_fines
           SET waived_amount = $2, balance_amount = $3, status = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [fine.id, newWaived, newBalance, newStatus]
        );
        await client.query(
          `INSERT INTO library_fine_adjustments (fine_id, adjustment_type, amount, reason, approved_by, created_by)
           VALUES ($1, 'waiver', $2, $3, $4, $4)`,
          [fine.id, waiveAmt, waiver.reason, actorId || null]
        );
      }

      await logLibraryAuditTx(client, actorId, 'DECIDE_FINE_WAIVER', 'library_fine_waiver', waiverId, payload);
      return updWaiver.rows[0];
    });
  },

  async listDigitalResources(filters = {}, actor) {
    const params = [];
    const conds = ['r.is_active = TRUE'];
    if (filters.category) {
      params.push(filters.category);
      conds.push(`r.category = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search.trim()}%`);
      conds.push(`(r.title ILIKE $${params.length} OR COALESCE(r.author, '') ILIKE $${params.length} OR COALESCE(r.subject, '') ILIKE $${params.length})`);
    }

    // Apply portal role-scoped filtering for restricted resources
    if (actor?.role === ROLES.STUDENT) {
      const stuRes = await query(
        `SELECT se.branch_id FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
         WHERE sp.user_id = $1 ORDER BY se.created_at DESC LIMIT 1`,
        [actor.id]
      );
      const stuBranch = stuRes.rows[0]?.branch_id || null;
      params.push(stuBranch);
      conds.push(`r.access_type <> 'faculty_only' AND (r.access_type <> 'branch_restricted' OR r.branch_id IS NULL OR r.branch_id = $${params.length})`);
    } else if (actor?.role === ROLES.PARENT) {
      conds.push(`r.access_type IN ('public', 'college_only')`);
    }

    const res = await query(
      `SELECT r.*, b.name AS branch_name, d.name AS department_name, bk.title AS linked_book_title
       FROM library_digital_resources r
       LEFT JOIN branches b ON b.id = r.branch_id
       LEFT JOIN departments d ON d.id = r.department_id
       LEFT JOIN library_books bk ON bk.id = r.book_id
       WHERE ${conds.join(' AND ')}
       ORDER BY r.created_at DESC
       LIMIT 200`,
      params
    );
    return res.rows;
  },

  async saveDigitalResource(payload, actorId) {
    return withTransaction(async (client) => {
      let resource;
      if (payload.id) {
        const res = await client.query(
          `UPDATE library_digital_resources
           SET title = $2, author = $3, publisher = $4, description = $5, subject = $6, category = $7,
               resource_type = $8, file_url = $9, external_access_url = $10, external_usage_instructions = $11,
               file_size_mb = $12, access_type = $13, department_id = $14, branch_id = $15, book_id = $16,
               academic_year_scope = $17, version_label = $18, is_reference_only = $19, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1
           RETURNING *`,
          [
            payload.id, payload.title, payload.author || null, payload.publisher || null, payload.description || null,
            payload.subject || null, payload.category || 'E-Book', payload.resource_type,
            payload.file_url || null, payload.external_access_url || null, payload.external_usage_instructions || null,
            payload.file_size_mb || null, payload.access_type, payload.department_id || null, payload.branch_id || null,
            payload.book_id || null, payload.academic_year_scope || 'all', payload.version_label || 'v1.0',
            Boolean(payload.is_reference_only),
          ]
        );
        if (!res.rows.length) throw new ApiError(404, 'Digital resource not found.');
        resource = res.rows[0];
      } else {
        const res = await client.query(
          `INSERT INTO library_digital_resources (
             title, author, publisher, description, subject, category, resource_type,
             file_url, external_access_url, external_usage_instructions, file_size_mb, access_type,
             department_id, branch_id, book_id, academic_year_scope, version_label, is_reference_only, uploaded_by
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
           RETURNING *`,
          [
            payload.title, payload.author || null, payload.publisher || null, payload.description || null,
            payload.subject || null, payload.category || 'E-Book', payload.resource_type,
            payload.file_url || null, payload.external_access_url || null, payload.external_usage_instructions || null,
            payload.file_size_mb || null, payload.access_type, payload.department_id || null, payload.branch_id || null,
            payload.book_id || null, payload.academic_year_scope || 'all', payload.version_label || 'v1.0',
            Boolean(payload.is_reference_only), actorId || null,
          ]
        );
        resource = res.rows[0];
      }

      await client.query(
        `INSERT INTO library_resource_versions (resource_id, version_label, file_url, changelog, uploaded_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [resource.id, resource.version_label || 'v1.0', resource.file_url || resource.external_access_url || null, payload.changelog || 'Published version', actorId || null]
      );
      await logLibraryAuditTx(client, actorId, 'SAVE_DIGITAL_RESOURCE', 'library_digital_resource', resource.id, {
        title: resource.title,
        access_type: resource.access_type,
      });
      return resource;
    });
  },

  async logDigitalAccess(resourceId, accessType, actor, meta = {}) {
    return withTransaction(async (client) => {
      const rRes = await client.query(`SELECT * FROM library_digital_resources WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [resourceId]);
      if (!rRes.rows.length) throw new ApiError(404, 'Digital resource not found.');
      const resRow = rRes.rows[0];

      // Enforce access isolation rules strictly
      if (resRow.access_type === 'faculty_only' && actor?.role === ROLES.STUDENT) {
        throw new ApiError(403, 'Access denied: this reference resource is restricted to faculty and staff.');
      }
      if (resRow.access_type === 'branch_restricted' && resRow.branch_id && actor?.role === ROLES.STUDENT) {
        const stuRes = await client.query(
          `SELECT se.branch_id FROM student_profiles sp
           JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
           WHERE sp.user_id = $1 ORDER BY se.created_at DESC LIMIT 1`,
          [actor.id]
        );
        if (stuRes.rows[0]?.branch_id !== resRow.branch_id) {
          throw new ApiError(403, 'Access denied: this digital resource belongs to a different academic branch.');
        }
      }

      await client.query(
        `INSERT INTO library_digital_resource_access_logs (resource_id, user_id, access_type, ip_address, user_agent)
         VALUES ($1, $2, $3, $4, $5)`,
        [resourceId, actor.id, accessType === 'download' ? 'download' : 'view', meta.ip || null, meta.userAgent || null]
      );

      const upd = await client.query(
        `UPDATE library_digital_resources
         SET view_count = view_count + CASE WHEN $2 = 'view' THEN 1 ELSE 0 END,
             download_count = download_count + CASE WHEN $2 = 'download' THEN 1 ELSE 0 END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [resourceId, accessType === 'download' ? 'download' : 'view']
      );
      return upd.rows[0];
    });
  },

  async listVisits(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.status) {
      params.push(filters.status);
      conds.push(`v.status = $${params.length}`);
    }
    if (filters.date) {
      params.push(filters.date);
      conds.push(`v.visit_date = $${params.length}::date`);
    }
    const res = await query(
      `SELECT v.*, m.member_number, m.member_category,
              COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS visitor_name,
              l.name AS location_name, s.seat_code, s.zone
       FROM library_visits v
       JOIN library_memberships m ON m.id = v.membership_id
       JOIN users u ON u.id = v.user_id
       LEFT JOIN student_profiles sp ON sp.id = m.student_profile_id
       LEFT JOIN faculty_profiles fp ON fp.id = m.faculty_profile_id
       LEFT JOIN libraries l ON l.id = v.library_location_id
       LEFT JOIN library_reading_room_seats s ON s.id = v.seat_id
       WHERE ${conds.join(' AND ')}
       ORDER BY v.check_in_at DESC
       LIMIT 200`,
      params
    );
    return res.rows;
  },

  async checkInVisit(payload, actor) {
    return withTransaction(async (client) => {
      let memRes;
      if (payload.membership_id) {
        memRes = await client.query(`SELECT * FROM library_memberships WHERE id = $1 FOR UPDATE`, [payload.membership_id]);
      } else if (payload.member_number) {
        memRes = await client.query(`SELECT * FROM library_memberships WHERE member_number = $1 FOR UPDATE`, [payload.member_number]);
      } else {
        memRes = await client.query(`SELECT * FROM library_memberships WHERE user_id = $1 FOR UPDATE`, [actor.id]);
      }
      if (!memRes.rows.length) throw new ApiError(404, 'Library membership required for library check-in.');
      const member = memRes.rows[0];

      // Prevent double active check-in
      const activeVisit = await client.query(
        `SELECT id FROM library_visits WHERE membership_id = $1 AND status = 'checked_in'`,
        [member.id]
      );
      if (activeVisit.rows.length) {
        throw new ApiError(409, 'Member is already checked into the library. Check out the active visit first.');
      }

      if (payload.seat_id) {
        const seatRes = await client.query(`SELECT * FROM library_reading_room_seats WHERE id = $1 FOR UPDATE`, [payload.seat_id]);
        if (!seatRes.rows.length) throw new ApiError(404, 'Reading room seat not found.');
        if (seatRes.rows[0].status !== 'available') {
          throw new ApiError(409, `Seat ${seatRes.rows[0].seat_code} is currently "${seatRes.rows[0].status}".`);
        }
        await client.query(`UPDATE library_reading_room_seats SET status = 'occupied' WHERE id = $1`, [payload.seat_id]);
      }

      const visitCode = `VIS-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const ins = await client.query(
        `INSERT INTO library_visits (
           visit_code, membership_id, user_id, student_profile_id, faculty_profile_id,
           library_location_id, seat_id, purpose, recorded_by, notes
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          visitCode, member.id, member.user_id, member.student_profile_id, member.faculty_profile_id,
          payload.library_location_id || null, payload.seat_id || null, payload.purpose || 'Reading & Self-Study',
          actor?.id || null, payload.notes || null,
        ]
      );
      await logLibraryAuditTx(client, actor?.id, 'LIBRARY_CHECK_IN', 'library_visit', ins.rows[0].id, {
        visit_code: visitCode,
        seat_id: payload.seat_id || null,
      });
      return ins.rows[0];
    });
  },

  async checkOutVisit(visitId, actor) {
    return withTransaction(async (client) => {
      const vRes = await client.query(`SELECT * FROM library_visits WHERE id = $1 FOR UPDATE`, [visitId]);
      if (!vRes.rows.length) throw new ApiError(404, 'Library visit record not found.');
      const visit = vRes.rows[0];
      if (visit.status !== 'checked_in') throw new ApiError(409, 'Visit has already checked out.');

      const upd = await client.query(
        `UPDATE library_visits
         SET status = 'checked_out',
             check_out_at = CURRENT_TIMESTAMP,
             duration_minutes = GREATEST(1, EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - check_in_at))::int / 60)
         WHERE id = $1
         RETURNING *`,
        [visitId]
      );

      if (visit.seat_id) {
        await client.query(`UPDATE library_reading_room_seats SET status = 'available' WHERE id = $1`, [visit.seat_id]);
      }
      await logLibraryAuditTx(client, actor?.id, 'LIBRARY_CHECK_OUT', 'library_visit', visitId, {});
      return upd.rows[0];
    });
  },

  async reserveSeat(payload, actor) {
    return withTransaction(async (client) => {
      let memRes;
      if (payload.membership_id) {
        memRes = await client.query(`SELECT * FROM library_memberships WHERE id = $1`, [payload.membership_id]);
      } else {
        memRes = await client.query(`SELECT * FROM library_memberships WHERE user_id = $1`, [actor.id]);
      }
      if (!memRes.rows.length) throw new ApiError(404, 'Active library membership required for reading room booking.');
      const member = memRes.rows[0];

      const seatRes = await client.query(`SELECT * FROM library_reading_room_seats WHERE id = $1 FOR UPDATE`, [payload.seat_id]);
      if (!seatRes.rows.length) throw new ApiError(404, 'Seat not found.');
      if (seatRes.rows[0].status === 'maintenance') throw new ApiError(409, 'Seat is currently under maintenance.');

      const resDate = payload.reservation_date || new Date().toISOString().slice(0, 10);
      const overlap = await client.query(
        `SELECT id FROM library_seat_reservations
         WHERE seat_id = $1 AND reservation_date = $2::date AND status IN ('reserved', 'checked_in')
           AND NOT ($4::time <= start_time OR $3::time >= end_time)`,
        [payload.seat_id, resDate, payload.start_time, payload.end_time]
      );
      if (overlap.rows.length) throw new ApiError(409, `Seat ${seatRes.rows[0].seat_code} is already reserved during that slot.`);

      const ins = await client.query(
        `INSERT INTO library_seat_reservations (seat_id, membership_id, user_id, reservation_date, start_time, end_time)
         VALUES ($1, $2, $3, $4::date, $5::time, $6::time)
         RETURNING *`,
        [payload.seat_id, member.id, member.user_id, resDate, payload.start_time, payload.end_time]
      );
      return ins.rows[0];
    });
  },

  async getMyLibraryOverview(actor) {
    const settingsRes = await query(`SELECT * FROM library_settings WHERE id = 1 LIMIT 1`);
    const settings = settingsRes.rows[0] || { parent_view_enabled: true };

    if (actor.role === ROLES.PARENT) {
      if (!settings.parent_view_enabled) {
        throw new ApiError(403, 'Parent visibility into student library records is currently disabled by institutional policy.');
      }
      const childrenRes = await query(
        `SELECT sp.id AS student_id, sp.user_id, sp.admission_number,
                TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
                m.id AS membership_id, m.member_number, m.status AS membership_status, m.max_books_allowed
         FROM parent_student_links psl
         JOIN parent_profiles pp ON pp.id = psl.parent_id
         JOIN student_profiles sp ON sp.id = psl.student_id
         LEFT JOIN library_memberships m ON m.student_profile_id = sp.id
         WHERE pp.user_id = $1`,
        [actor.id]
      );
      const children = [];
      for (const ch of childrenRes.rows) {
        const loansRes = ch.membership_id
          ? await query(
              `SELECT l.*, b.title AS book_title, cp.accession_number
               FROM library_loans l
               JOIN library_books b ON b.id = l.book_id
               JOIN library_book_copies cp ON cp.id = l.copy_id
               WHERE l.membership_id = $1 ORDER BY l.issued_at DESC LIMIT 20`,
              [ch.membership_id]
            )
          : { rows: [] };
        const finesRes = ch.membership_id
          ? await query(`SELECT * FROM library_fines WHERE membership_id = $1 ORDER BY created_at DESC LIMIT 20`, [ch.membership_id])
          : { rows: [] };
        children.push({ ...ch, loans: loansRes.rows, fines: finesRes.rows });
      }
      return { role: 'parent', settings, children };
    }

    const memRes = await query(
      `SELECT m.*,
              COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS full_name,
              u.email
       FROM library_memberships m
       JOIN users u ON u.id = m.user_id
       LEFT JOIN student_profiles sp ON sp.id = m.student_profile_id
       LEFT JOIN faculty_profiles fp ON fp.id = m.faculty_profile_id
       WHERE m.user_id = $1 LIMIT 1`,
      [actor.id]
    );
    const membership = memRes.rows[0] || null;
    const [loansRes, resvRes, finesRes, visitsRes, digitalRes] = await Promise.all([
      membership
        ? query(
            `SELECT l.*, b.title AS book_title, b.primary_author, cp.accession_number, cp.barcode
             FROM library_loans l
             JOIN library_books b ON b.id = l.book_id
             JOIN library_book_copies cp ON cp.id = l.copy_id
             WHERE l.membership_id = $1
             ORDER BY l.issued_at DESC LIMIT 50`,
            [membership.id]
          )
        : Promise.resolve({ rows: [] }),
      membership
        ? query(
            `SELECT r.*, b.title AS book_title, b.primary_author
             FROM library_reservations r
             JOIN library_books b ON b.id = r.book_id
             WHERE r.membership_id = $1
             ORDER BY r.created_at DESC LIMIT 30`,
            [membership.id]
          )
        : Promise.resolve({ rows: [] }),
      membership
        ? query(
            `SELECT f.*, cp.accession_number, b.title AS book_title
             FROM library_fines f
             LEFT JOIN library_book_copies cp ON cp.id = f.copy_id
             LEFT JOIN library_books b ON b.id = cp.book_id
             WHERE f.membership_id = $1
             ORDER BY f.created_at DESC LIMIT 30`,
            [membership.id]
          )
        : Promise.resolve({ rows: [] }),
      membership
        ? query(
            `SELECT v.*, l.name AS location_name, s.seat_code
             FROM library_visits v
             LEFT JOIN libraries l ON l.id = v.library_location_id
             LEFT JOIN library_reading_room_seats s ON s.id = v.seat_id
             WHERE v.membership_id = $1
             ORDER BY v.check_in_at DESC LIMIT 20`,
            [membership.id]
          )
        : Promise.resolve({ rows: [] }),
      LibraryCirculationFinesService.listDigitalResources({}, actor),
    ]);

    return {
      role: actor.role,
      settings,
      membership,
      loans: loansRes.rows,
      reservations: resvRes.rows,
      fines: finesRes.rows,
      visits: visitsRes.rows,
      digital_resources: digitalRes,
    };
  },
};
