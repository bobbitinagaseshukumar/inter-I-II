import { db, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { cache } from '../utils/cache.js';
import { env } from '../config/env.js';
import { ROLES } from '../config/roles.js';
import { AuditRepository } from '../repositories/index.js';
import { resolveReportingPeriod } from './controlCenterKpi.service.js';

const EXECUTIVE_ROLES = new Set([ROLES.CHAIRMAN, ROLES.SUPER_ADMIN]);

async function recordAudit(user, { action, entityType, entityId, previousState, newState, reason, ip }) {
  try {
    await AuditRepository.logAdminAction({
      actorId: user.id,
      actorName: user.name || user.email || user.role,
      actorRole: user.role,
      action,
      entityType,
      entityId: String(entityId),
      previousState: previousState || null,
      newState: newState || null,
      reason: reason || null,
      ipAddress: ip || null,
    });
  } catch {
    // Fallback direct insert if AuditRepository signature differs
    await db.query(
      `INSERT INTO admin_audit_logs (actor_id, actor_name, actor_role, action, entity_type, entity_id, previous_state, new_state, reason, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        user.id,
        user.name || user.email || user.role,
        user.role,
        action,
        entityType,
        String(entityId),
        previousState ? JSON.stringify(previousState) : null,
        newState ? JSON.stringify(newState) : null,
        reason || null,
        ip || null,
      ]
    ).catch(() => {});
  }
}

export class ControlCenterGovService {
  // =========================================================================
  // 1. CENTRALIZED APPROVAL CENTER (DELEGATES TO CANONICAL MODULE RULES)
  // =========================================================================

  static async listPendingApprovals(user, { category = 'all' } = {}) {
    const role = String(user.role || '').toLowerCase();
    const isExec = EXECUTIVE_ROLES.has(role);
    const isPrincipal = role === ROLES.PRINCIPAL;
    const isAccountant = role === ROLES.ACCOUNTANT;

    if (!isExec && !isPrincipal && !isAccountant && role !== ROLES.ADMISSION_STAFF && role !== ROLES.HR_ADMIN) {
      throw ApiError.forbidden('Your role does not have centralized approval queue access.');
    }

    const queries = [];

    // 1. Admissions
    if (isExec || isPrincipal || role === ROLES.ADMISSION_STAFF) {
      queries.push(
        db.query(`
          SELECT id::text AS id, 'admission' AS category, 'Admission Application' AS module_label,
                 application_number AS reference_code,
                 student_name || ' (' || COALESCE(branch_code, 'General') || ')' AS title,
                 status AS current_status, 'high' AS priority, created_at,
                 '/dashboard/chairman/admissions' AS drilldown_path
          FROM admission_applications
          WHERE status IN ('submitted', 'under_review', 'documents_pending')
          ORDER BY created_at DESC LIMIT 20
        `).catch(() => ({ rows: [] }))
      );
    }

    // 2. Student Profile Corrections
    if (isExec || isPrincipal) {
      queries.push(
        db.query(`
          SELECT spc.id::text AS id, 'student_profile_correction' AS category, 'Student Profile Correction' AS module_label,
                 'CORR-' || LEFT(spc.id::text, 8) AS reference_code,
                 COALESCE(sp.first_name || ' ' || sp.last_name, 'Student') || ': ' || COALESCE(spc.field_name, 'profile') AS title,
                 spc.status AS current_status, 'normal' AS priority, spc.created_at,
                 '/dashboard/chairman/students' AS drilldown_path
          FROM student_profile_change_requests spc
          LEFT JOIN student_profiles sp ON sp.id = spc.student_id
          WHERE spc.status = 'pending'
          ORDER BY spc.created_at DESC LIMIT 20
        `).catch(() => ({ rows: [] }))
      );
    }

    // 3. Student Leaves
    if (isExec || isPrincipal) {
      queries.push(
        db.query(`
          SELECT slr.id::text AS id, 'student_leave' AS category, 'Student Leave Request' AS module_label,
                 'SLV-' || LEFT(slr.id::text, 8) AS reference_code,
                 COALESCE(sp.first_name || ' ' || sp.last_name, 'Student') || ' (' || slr.leave_type || ')' AS title,
                 slr.status AS current_status, 'normal' AS priority, slr.created_at,
                 '/dashboard/chairman/leaves' AS drilldown_path
          FROM student_leave_requests slr
          LEFT JOIN student_profiles sp ON sp.id = slr.student_id
          WHERE slr.status = 'pending'
          ORDER BY slr.created_at DESC LIMIT 20
        `).catch(() => ({ rows: [] }))
      );
    }

    // 4. Faculty Leaves
    if (isExec || isPrincipal || role === ROLES.HR_ADMIN) {
      queries.push(
        db.query(`
          SELECT flr.id::text AS id, 'faculty_leave' AS category, 'Faculty Leave Request' AS module_label,
                 'FLV-' || LEFT(flr.id::text, 8) AS reference_code,
                 COALESCE(fp.first_name || ' ' || fp.last_name, 'Faculty') || ' (' || flr.total_days || 'd ' || flr.leave_type_code || ')' AS title,
                 flr.status AS current_status, 'high' AS priority, flr.created_at,
                 '/dashboard/chairman/leaves' AS drilldown_path
          FROM faculty_leave_requests flr
          LEFT JOIN faculty_profiles fp ON fp.id = flr.faculty_id
          WHERE flr.status = 'PENDING'
          ORDER BY flr.created_at DESC LIMIT 20
        `).catch(() => ({ rows: [] }))
      );
    }

    // 5. Timetable Change Requests
    if (isExec || isPrincipal) {
      queries.push(
        db.query(`
          SELECT id::text AS id, 'timetable_change' AS category, 'Timetable Modification' AS module_label,
                 'TT-' || LEFT(id::text, 8) AS reference_code,
                 COALESCE(reason, 'Timetable slot change request') AS title,
                 status AS current_status, 'normal' AS priority, created_at,
                 '/dashboard/chairman/timetables' AS drilldown_path
          FROM timetable_change_requests
          WHERE status IN ('pending', 'submitted')
          ORDER BY created_at DESC LIMIT 20
        `).catch(() => ({ rows: [] }))
      );
    }

    // 6. Expense Approvals (STRICT Financial RBAC: Chairman / Super Admin or Principal for pending_principal)
    if (isExec || isPrincipal) {
      const statusClause = isExec
        ? `approval_status IN ('pending_chairman', 'pending_principal')`
        : `approval_status = 'pending_principal'`;
      queries.push(
        db.query(`
          SELECT id::text AS id, 'expense' AS category, 'Expense Approval' AS module_label,
                 request_number AS reference_code,
                 title || ' (₹' || estimated_amount || ')' AS title,
                 approval_status AS current_status, priority, created_at,
                 '/dashboard/chairman/expenses' AS drilldown_path
          FROM expense_requests
          WHERE ${statusClause}
          ORDER BY created_at DESC LIMIT 20
        `).catch(() => ({ rows: [] }))
      );
    }

    // 7. Website CMS Submitted Pages
    if (isExec || isPrincipal) {
      queries.push(
        db.query(`
          SELECT id::text AS id, 'website_page' AS category, 'Website CMS Publication' AS module_label,
                 '/' || slug AS reference_code,
                 title, status AS current_status, 'normal' AS priority, created_at,
                 '/admin/website/pages' AS drilldown_path
          FROM website_pages
          WHERE status = 'SUBMITTED'
          ORDER BY created_at DESC LIMIT 20
        `).catch(() => ({ rows: [] }))
      );
    }

    // 8. Payment Proof Verifications (Accountant / Chairman)
    if (isExec || isAccountant) {
      queries.push(
        db.query(`
          SELECT id::text AS id, 'payment_proof' AS category, 'Fee Payment Proof Verification' AS module_label,
                 COALESCE(transaction_reference, 'PROOF') AS reference_code,
                 'Payment Proof Verification (₹' || COALESCE(amount, 0) || ')' AS title,
                 status AS current_status, 'high' AS priority, created_at,
                 '/dashboard/accountant/verification' AS drilldown_path
          FROM payment_proofs
          WHERE status = 'pending'
          ORDER BY created_at DESC LIMIT 20
        `).catch(() => ({ rows: [] }))
      );
    }

    const results = await Promise.all(queries);
    let combined = results.flatMap((r) => r.rows);
    if (category && category !== 'all') {
      combined = combined.filter((item) => item.category === category);
    }
    combined.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return combined;
  }

  static async executeApprovalAction(category, entityId, { action, comment = '' }, user, ip) {
    const normalizedAction = String(action || '').toLowerCase();
    if (!['approve', 'reject', 'clarify'].includes(normalizedAction)) {
      throw ApiError.badRequest('Action must be approve, reject, or clarify.');
    }
    const role = String(user.role || '').toLowerCase();
    const isExec = EXECUTIVE_ROLES.has(role);
    const isPrincipal = role === ROLES.PRINCIPAL;

    return withTransaction(async (client) => {
      if (category === 'expense') {
        if (!isExec && !isPrincipal) {
          throw ApiError.forbidden('Only Chairman, Super Admin, or authorized Principal can decide expense approvals.');
        }
        const curRes = await client.query(`SELECT * FROM expense_requests WHERE id = $1 FOR UPDATE`, [entityId]);
        if (curRes.rows.length === 0) throw ApiError.notFound('Expense request not found');
        const cur = curRes.rows[0];

        if (cur.requested_by === user.id) {
          throw ApiError.forbidden('Segregation of duties violation: requester cannot self-approve their own expense request.');
        }
        if (cur.approval_status === 'approved' || cur.approval_status === 'rejected') {
          throw ApiError.conflict(`Expense request ${cur.request_number} is already finalized (${cur.approval_status}).`);
        }
        if (cur.approval_status === 'pending_chairman' && !isExec) {
          throw ApiError.forbidden('This expense requires Chairman / Super Admin approval.');
        }

        const nextStatus =
          normalizedAction === 'approve'
            ? 'approved'
            : normalizedAction === 'reject'
            ? 'rejected'
            : 'returned';
        const isApprove = nextStatus === 'approved';
        const upd = await client.query(
          `UPDATE expense_requests
           SET approval_status = $1,
               approved_amount = $2,
               approved_by = $3,
               approved_at = $4,
               remarks = COALESCE($5, remarks),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $6
           RETURNING *`,
          [
            nextStatus,
            isApprove ? (cur.approved_amount ?? cur.estimated_amount) : cur.approved_amount,
            isApprove ? user.id : cur.approved_by,
            isApprove ? new Date() : cur.approved_at,
            comment || null,
            entityId,
          ]
        );
        await client.query(
          `INSERT INTO expense_approval_history (expense_request_id, approver_id, decision, previous_status, new_status, remarks)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            entityId,
            user.id,
            normalizedAction === 'approve' ? 'APPROVED' : normalizedAction === 'reject' ? 'REJECTED' : 'RETURNED',
            cur.approval_status,
            nextStatus,
            comment || 'Decided via Control Center',
          ]
        );
        await recordAudit(user, {
          action: `control_center_${normalizedAction}_expense`,
          entityType: 'expense_requests',
          entityId,
          previousState: { approval_status: cur.approval_status },
          newState: { approval_status: nextStatus },
          reason: comment,
          ip,
        });
        cache.invalidatePrefix('cc_');
        return upd.rows[0];
      }

      if (category === 'faculty_leave') {
        if (!isExec && !isPrincipal && role !== ROLES.HR_ADMIN) {
          throw ApiError.forbidden('Unauthorized to approve/reject faculty leave requests.');
        }
        const curRes = await client.query(`SELECT * FROM faculty_leave_requests WHERE id = $1 FOR UPDATE`, [entityId]);
        if (curRes.rows.length === 0) throw ApiError.notFound('Faculty leave request not found');
        const cur = curRes.rows[0];
        if (cur.status !== 'PENDING') {
          throw ApiError.conflict(`Faculty leave request is already ${cur.status}.`);
        }
        const nextStatus = normalizedAction === 'approve' ? 'APPROVED' : 'REJECTED';
        const upd = await client.query(
          `UPDATE faculty_leave_requests SET status = $1, reviewed_by = $2, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4 RETURNING *`,
          [nextStatus, user.id, comment || null, entityId]
        );
        await recordAudit(user, {
          action: `control_center_${normalizedAction}_faculty_leave`,
          entityType: 'faculty_leave_requests',
          entityId,
          previousState: { status: cur.status },
          newState: { status: nextStatus },
          reason: comment,
          ip,
        });
        return upd.rows[0];
      }

      if (category === 'student_leave') {
        if (!isExec && !isPrincipal) {
          throw ApiError.forbidden('Unauthorized to approve/reject student leave requests.');
        }
        const curRes = await client.query(`SELECT * FROM student_leave_requests WHERE id = $1 FOR UPDATE`, [entityId]);
        if (curRes.rows.length === 0) throw ApiError.notFound('Student leave request not found');
        const cur = curRes.rows[0];
        if (cur.status !== 'pending') {
          throw ApiError.conflict(`Student leave request is already ${cur.status}.`);
        }
        const nextStatus = normalizedAction === 'approve' ? 'approved' : 'rejected';
        const upd = await client.query(
          `UPDATE student_leave_requests SET status = $1, reviewed_by = $2, reviewed_at = CURRENT_TIMESTAMP, review_comment = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4 RETURNING *`,
          [nextStatus, user.id, comment || null, entityId]
        );
        await recordAudit(user, {
          action: `control_center_${normalizedAction}_student_leave`,
          entityType: 'student_leave_requests',
          entityId,
          previousState: { status: cur.status },
          newState: { status: nextStatus },
          reason: comment,
          ip,
        });
        return upd.rows[0];
      }

      if (category === 'website_page') {
        if (!isExec && !isPrincipal) {
          throw ApiError.forbidden('Unauthorized to approve website CMS pages.');
        }
        const curRes = await client.query(`SELECT * FROM website_pages WHERE id = $1 FOR UPDATE`, [entityId]);
        if (curRes.rows.length === 0) throw ApiError.notFound('Website page not found');
        const cur = curRes.rows[0];
        if (cur.status === 'PUBLISHED' && normalizedAction === 'approve') {
          throw ApiError.conflict('Website page is already published.');
        }
        const nextStatus = normalizedAction === 'approve' ? 'PUBLISHED' : 'DRAFT';
        const isPub = nextStatus === 'PUBLISHED';
        const upd = await client.query(
          `UPDATE website_pages
           SET status = $1, approved_by = $2, approved_at = CURRENT_TIMESTAMP,
               published_by = $3, published_at = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $5 RETURNING *`,
          [nextStatus, user.id, isPub ? user.id : cur.published_by, isPub ? new Date() : cur.published_at, entityId]
        );
        await recordAudit(user, {
          action: `control_center_${normalizedAction}_website_page`,
          entityType: 'website_pages',
          entityId,
          previousState: { status: cur.status },
          newState: { status: nextStatus },
          reason: comment,
          ip,
        });
        return upd.rows[0];
      }

      if (category === 'admission') {
        if (!isExec && !isPrincipal && role !== ROLES.ADMISSION_STAFF) {
          throw ApiError.forbidden('Unauthorized to decide admission applications.');
        }
        const curRes = await client.query(`SELECT * FROM admission_applications WHERE id = $1 FOR UPDATE`, [entityId]);
        if (curRes.rows.length === 0) throw ApiError.notFound('Admission application not found');
        const cur = curRes.rows[0];
        if (['approved', 'enrolled', 'rejected'].includes(cur.status)) {
          throw ApiError.conflict(`Admission ${cur.application_number} is already finalized (${cur.status}).`);
        }
        const nextStatus = normalizedAction === 'approve' ? 'approved' : normalizedAction === 'reject' ? 'rejected' : 'documents_pending';
        const upd = await client.query(
          `UPDATE admission_applications SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
          [nextStatus, entityId]
        );
        await client.query(
          `INSERT INTO admission_decision_history (application_id, action, from_status, to_status, decided_by, decided_by_role, decided_by_name, reason)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [entityId, normalizedAction, cur.status, nextStatus, user.id, role, user.name || user.email, comment || 'Reviewed in Control Center']
        );
        await recordAudit(user, {
          action: `control_center_${normalizedAction}_admission`,
          entityType: 'admission_applications',
          entityId,
          previousState: { status: cur.status },
          newState: { status: nextStatus },
          reason: comment,
          ip,
        });
        cache.invalidatePrefix('cc_');
        return upd.rows[0];
      }

      throw ApiError.badRequest(`Unsupported approval category "${category}"`);
    });
  }

  // =========================================================================
  // 2. RULE-DRIVEN INSTITUTIONAL ALERTS ENGINE
  // =========================================================================

  static async syncRuleAlerts() {
    // Evaluate REAL live DB conditions (never fake sample alerts)
    const [lowStockRes, overdueLibRes, pendingExpRes, expiringHrRes, highDuesRes] = await Promise.all([
      db.query(`SELECT id, sku, item_name, current_quantity, reorder_level FROM inventory_stock_items WHERE current_quantity <= reorder_level LIMIT 10`).catch(() => ({ rows: [] })),
      db.query(`SELECT COUNT(*)::int AS cnt FROM library_loans WHERE status = 'overdue' OR (status = 'active' AND due_date < NOW())`).catch(() => ({ rows: [{ cnt: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS cnt FROM expense_requests WHERE approval_status IN ('pending_chairman','pending_principal') AND created_at < NOW() - INTERVAL '48 hours'`).catch(() => ({ rows: [{ cnt: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS cnt FROM hr_employment_contracts WHERE end_date IS NOT NULL AND end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '30 days'`).catch(() => ({ rows: [{ cnt: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS cnt, COALESCE(SUM(balance_due), 0)::numeric(14,2) AS amt FROM student_fee_accounts WHERE balance_due > 10000`).catch(() => ({ rows: [{ cnt: 0, amt: 0 }] })),
    ]);

    const upserts = [];
    for (const item of lowStockRes.rows) {
      upserts.push({
        key: `INV_LOW_STOCK_${item.id}`,
        category: 'infrastructure',
        severity: Number(item.current_quantity) === 0 ? 'high' : 'warning',
        title: `Low Stock: ${item.item_name} (${item.sku})`,
        description: `Remaining quantity ${item.current_quantity} is at or below reorder threshold ${item.reorder_level}.`,
        sourceModule: 'Inventory Management',
        entityType: 'inventory_stock_items',
        entityId: String(item.id),
        assignedRole: 'inventory_admin',
        recommendedAction: 'Raise a replenishment purchase request from Inventory Procurement.',
        drilldownPath: '/dashboard/chairman/inventory/stock',
      });
    }

    if ((overdueLibRes.rows[0]?.cnt || 0) > 0) {
      upserts.push({
        key: 'LIB_OVERDUE_BOOKS_ACTIVE',
        category: 'infrastructure',
        severity: 'warning',
        title: `${overdueLibRes.rows[0].cnt} Library Book Loan(s) Overdue`,
        description: `Active loans have passed their scheduled return due date.`,
        sourceModule: 'Library Management',
        entityType: 'library_loans',
        entityId: 'overdue_aggregate',
        assignedRole: 'librarian',
        recommendedAction: 'Send overdue reminders or assess fines in Library Circulation.',
        drilldownPath: '/dashboard/chairman/library/overdue',
      });
    }

    if ((pendingExpRes.rows[0]?.cnt || 0) > 0) {
      upserts.push({
        key: 'FIN_EXPENSE_APPROVAL_DELAY',
        category: 'administration',
        severity: 'high',
        title: `${pendingExpRes.rows[0].cnt} Expense Request(s) Pending > 48 Hours`,
        description: `Submitted expense approvals have awaited decision for over 48 hours.`,
        sourceModule: 'Expense Management',
        entityType: 'expense_requests',
        entityId: 'delayed_approvals',
        assignedRole: 'chairman',
        recommendedAction: 'Review pending requests in the Approval Center.',
        drilldownPath: '/admin/control-center/chairman',
      });
    }

    if ((expiringHrRes.rows[0]?.cnt || 0) > 0) {
      upserts.push({
        key: 'HR_CONTRACTS_EXPIRING_30D',
        category: 'administration',
        severity: 'warning',
        title: `${expiringHrRes.rows[0].cnt} Employment Contract(s) Expiring Within 30 Days`,
        description: `Review contract renewals for teaching/non-teaching staff.`,
        sourceModule: 'HR Administration',
        entityType: 'hr_employment_contracts',
        entityId: 'expiring_30d',
        assignedRole: 'hr_admin',
        recommendedAction: 'Initiate contract renewal or exit planning.',
        drilldownPath: '/dashboard/chairman/hr/contracts',
      });
    }

    if ((highDuesRes.rows[0]?.cnt || 0) > 0) {
      upserts.push({
        key: 'FIN_HIGH_OUTSTANDING_DUES',
        category: 'financial',
        severity: 'warning',
        title: `${highDuesRes.rows[0].cnt} Student Account(s) Have Outstanding Balances > ₹10,000`,
        description: `Aggregate high-balance dues stand at ₹${Number(highDuesRes.rows[0].amt || 0).toLocaleString('en-IN')}.`,
        sourceModule: 'Fee Management',
        entityType: 'student_fee_accounts',
        entityId: 'high_dues_aggregate',
        assignedRole: 'accountant',
        recommendedAction: 'Issue fee installment reminders via Fee Collections.',
        drilldownPath: '/dashboard/chairman/fees/dues',
      });
    }

    for (const a of upserts) {
      await db.query(
        `INSERT INTO dashboard_alerts (alert_key, category, severity, title, description, source_module, related_entity_type, related_entity_id, assigned_role, recommended_action, drilldown_path)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (alert_key)
         DO UPDATE SET description = EXCLUDED.description,
                       title = EXCLUDED.title,
                       severity = EXCLUDED.severity,
                       updated_at = CURRENT_TIMESTAMP`,
        [a.key, a.category, a.severity, a.title, a.description, a.sourceModule, a.entityType, a.entityId, a.assignedRole, a.recommendedAction, a.drilldownPath]
      );
    }
  }

  static async listAlerts(user, { status = 'open', category = 'all' } = {}) {
    await this.syncRuleAlerts();

    const params = [];
    const conds = [];
    if (status === 'open') {
      conds.push(`status NOT IN ('resolved', 'dismissed')`);
    } else if (status && status !== 'all') {
      params.push(status);
      conds.push(`status = $${params.length}`);
    }
    if (category && category !== 'all') {
      params.push(category);
      conds.push(`category = $${params.length}`);
    }

    const role = String(user.role || '').toLowerCase();
    if (!EXECUTIVE_ROLES.has(role) && role !== ROLES.PRINCIPAL) {
      params.push(role);
      conds.push(`assigned_role = $${params.length}`);
    }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const res = await db.query(
      `SELECT * FROM dashboard_alerts ${where}
       ORDER BY CASE severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'warning' THEN 3 ELSE 4 END, created_at DESC LIMIT 100`,
      params
    );
    return res.rows;
  }

  static async updateAlertStatus(alertId, { status, note = '', assignedTo = null }, user, ip) {
    const allowed = ['acknowledged', 'assigned', 'in_progress', 'resolved', 'dismissed'];
    if (!allowed.includes(status)) throw ApiError.badRequest('Invalid alert status transition');

    return withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM dashboard_alerts WHERE id = $1 FOR UPDATE`, [alertId]);
      if (curRes.rows.length === 0) throw ApiError.notFound('Alert not found');
      const cur = curRes.rows[0];

      const isAck = status === 'acknowledged';
      const isRes = status === 'resolved' || status === 'dismissed';
      const upd = await client.query(
        `UPDATE dashboard_alerts
         SET status = $1,
             assigned_to = COALESCE($2, assigned_to),
             acknowledged_by = $3,
             acknowledged_at = $4,
             resolved_by = $5,
             resolved_at = $6,
             resolution_note = $7,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $8
         RETURNING *`,
        [
          status,
          assignedTo || null,
          isAck ? user.id : cur.acknowledged_by,
          isAck ? new Date() : cur.acknowledged_at,
          isRes ? user.id : cur.resolved_by,
          isRes ? new Date() : cur.resolved_at,
          note || cur.resolution_note,
          alertId,
        ]
      );

      await client.query(
        `INSERT INTO dashboard_alert_history (alert_id, from_status, to_status, actor_id, actor_name, actor_role, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [alertId, cur.status, status, user.id, user.name || user.email, user.role, note || null]
      );

      await recordAudit(user, {
        action: `alert_${status}`,
        entityType: 'dashboard_alerts',
        entityId: alertId,
        previousState: { status: cur.status },
        newState: { status },
        reason: note,
        ip,
      });

      return upd.rows[0];
    });
  }

  // =========================================================================
  // 3. EXECUTIVE REPORT CENTER (ROLE-RESTRICTED, CSV EXPORT + HISTORY)
  // =========================================================================

  static getReportCatalog(role) {
    const r = String(role || '').toLowerCase();
    const isExec = EXECUTIVE_ROLES.has(r);
    const catalog = [
      { id: 'institutional_summary', title: 'Institutional Summary Report', roles: ['chairman', 'super_admin', 'principal'] },
      { id: 'student_enrollment', title: 'Branch & Year Student Enrollment Report', roles: ['chairman', 'super_admin', 'principal', 'admission_staff'] },
      { id: 'fee_collection', title: 'Verified Fee Collection Ledger Report', roles: ['chairman', 'super_admin', 'accountant'] },
      { id: 'outstanding_fees', title: 'Student Outstanding Fees Report', roles: ['chairman', 'super_admin', 'accountant', 'principal'] },
      { id: 'expenses', title: 'Approved Expense & Budget Report', roles: ['chairman', 'super_admin', 'accountant'] },
      { id: 'student_attendance', title: 'Student Attendance Register Summary', roles: ['chairman', 'super_admin', 'principal', 'department_head'] },
      { id: 'hr_workforce', title: 'HR Staff & Contract Status Report', roles: ['chairman', 'super_admin', 'hr_admin'] },
      { id: 'library_operations', title: 'Library Circulation & Overdue Report', roles: ['chairman', 'super_admin', 'principal', 'librarian'] },
      { id: 'inventory_assets', title: 'Inventory & Stock Status Report', roles: ['chairman', 'super_admin', 'principal', 'inventory_admin'] },
    ];
    return isExec ? catalog : catalog.filter((c) => c.roles.includes(r));
  }

  static async generateReport(category, filters = {}, format = 'json', user, ip) {
    const allowedCatalog = this.getReportCatalog(user.role);
    const def = allowedCatalog.find((c) => c.id === category);
    if (!def) {
      throw ApiError.forbidden(`Role "${user.role}" is not authorized to generate the "${category}" report.`);
    }

    const period = await resolveReportingPeriod(filters);
    let rows = [];

    if (category === 'student_enrollment' || category === 'institutional_summary') {
      const r = await db.query(
        `SELECT b.code AS branch_code, b.name AS branch_name, y.name AS year_name,
                COUNT(DISTINCT se.student_id)::int AS enrolled_students
         FROM student_enrollments se
         JOIN branches b ON b.id = se.branch_id
         JOIN years y ON y.id = se.year_id
         GROUP BY b.code, b.name, y.name
         ORDER BY b.code, y.name`
      );
      rows = r.rows;
    } else if (category === 'fee_collection') {
      const r = await db.query(
        `SELECT p.id, p.amount, p.payment_mode, p.status, p.transaction_date,
                sp.admission_number, sp.first_name || ' ' || sp.last_name AS student_name
         FROM payments p
         LEFT JOIN student_profiles sp ON sp.id = p.student_id
         WHERE p.status IN ('success','completed','paid','verified')
           AND p.transaction_date::date BETWEEN $1::date AND $2::date
         ORDER BY p.transaction_date DESC LIMIT 500`,
        [period.startDate, period.endDate]
      );
      rows = r.rows;
    } else if (category === 'outstanding_fees') {
      const r = await db.query(
        `SELECT sp.admission_number, sp.first_name || ' ' || sp.last_name AS student_name,
                sfa.net_payable, sfa.total_paid, sfa.balance_due, sfa.concession_amount
         FROM student_fee_accounts sfa
         JOIN student_profiles sp ON sp.id = sfa.student_id
         WHERE sfa.balance_due > 0
         ORDER BY sfa.balance_due DESC LIMIT 500`
      );
      rows = r.rows;
    } else if (category === 'expenses') {
      const r = await db.query(
        `SELECT er.request_number, er.title, er.estimated_amount, er.approved_amount, er.paid_amount,
                er.approval_status, er.payment_status, er.expense_date, ec.name AS category_name
         FROM expense_requests er
         LEFT JOIN expense_categories ec ON ec.id = er.category_id
         WHERE er.expense_date::date BETWEEN $1::date AND $2::date
         ORDER BY er.expense_date DESC LIMIT 500`,
        [period.startDate, period.endDate]
      );
      rows = r.rows;
    } else if (category === 'student_attendance') {
      const r = await db.query(
        `SELECT b.code AS branch_code, ats.session_date,
                COUNT(*)::int AS total_marked,
                COUNT(*) FILTER (WHERE ar.status IN ('present','late','excused','on_duty'))::int AS present_count
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id
         LEFT JOIN branches b ON b.id = ats.branch_id
         WHERE ats.session_date::date BETWEEN $1::date AND $2::date
         GROUP BY b.code, ats.session_date
         ORDER BY ats.session_date DESC LIMIT 200`,
        [period.startDate, period.endDate]
      );
      rows = r.rows;
    } else if (category === 'hr_workforce') {
      // Explicitly omit private salary_reference / identity document numbers
      const r = await db.query(
        `SELECT employee_code, full_name, designation_title, employee_scope, employment_type, employment_status, joining_date
         FROM hr_employee_profiles
         WHERE is_archived = FALSE
         ORDER BY full_name ASC LIMIT 500`
      );
      rows = r.rows;
    } else if (category === 'library_operations') {
      const r = await db.query(
        `SELECT ll.loan_number, lb.title AS book_title, ll.status, ll.issued_at, ll.due_date, ll.returned_at
         FROM library_loans ll
         JOIN library_books lb ON lb.id = ll.book_id
         ORDER BY ll.issued_at DESC LIMIT 300`
      );
      rows = r.rows;
    } else if (category === 'inventory_assets') {
      const r = await db.query(
        `SELECT sku, item_name, unit_of_measure, current_quantity, reorder_level, unit_cost
         FROM inventory_stock_items
         ORDER BY item_name ASC LIMIT 300`
      );
      rows = r.rows;
    }

    await db.query(
      `INSERT INTO dashboard_report_runs (report_category, export_format, filters_snapshot, row_count, generated_by, generated_by_name, generated_by_role)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [category, format, JSON.stringify({ ...filters, period: period.label }), rows.length, user.id, user.name || user.email, user.role]
    );

    await recordAudit(user, {
      action: 'generate_executive_report',
      entityType: 'dashboard_report_runs',
      entityId: category,
      newState: { format, rowCount: rows.length, period: period.label },
      ip,
    });

    if (format === 'csv') {
      const headers = rows.length > 0 ? Object.keys(rows[0]) : ['message'];
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csvLines = [headers.join(',')];
      for (const r of rows) {
        csvLines.push(headers.map((h) => esc(r[h])).join(','));
      }
      if (rows.length === 0) csvLines.push('"No records matched selected reporting window"');
      return { format: 'csv', filename: `${category}-${period.startDate}.csv`, csv: csvLines.join('\n'), rowCount: rows.length };
    }

    return {
      format: 'json',
      reportTitle: def.title,
      category,
      period,
      rowCount: rows.length,
      generatedAt: new Date().toISOString(),
      rows,
    };
  }

  static async listReportHistory(user) {
    const role = String(user.role || '').toLowerCase();
    const isExec = EXECUTIVE_ROLES.has(role);
    const res = await db.query(
      `SELECT id, report_category, export_format, filters_snapshot, row_count, generated_by_name, generated_by_role, created_at
       FROM dashboard_report_runs
       ${isExec ? '' : 'WHERE generated_by = $1'}
       ORDER BY created_at DESC LIMIT 40`,
      isExec ? [] : [user.id]
    );
    return res.rows;
  }

  // =========================================================================
  // 4. AUDIT TRAIL (READ-ONLY) & REAL SYSTEM HEALTH CHECKS (NO SECRETS)
  // =========================================================================

  static async listAuditLogs(user, { module = 'all', action = '', role = 'all', limit = 100 } = {}) {
    const r = String(user.role || '').toLowerCase();
    if (!EXECUTIVE_ROLES.has(r) && r !== ROLES.PRINCIPAL) {
      throw ApiError.forbidden('Only Chairman, Super Admin, or authorized Principal can inspect centralized audit logs.');
    }

    const params = [];
    const conds = [];
    if (module && module !== 'all') {
      params.push(module);
      conds.push(`entity_type = $${params.length}`);
    }
    if (role && role !== 'all') {
      params.push(role);
      conds.push(`LOWER(actor_role) = LOWER($${params.length})`);
    }
    if (action) {
      params.push(`%${action.trim()}%`);
      conds.push(`action ILIKE $${params.length}`);
    }
    params.push(Math.min(250, parseInt(limit, 10) || 100));
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const res = await db.query(
      `SELECT id, actor_name, actor_role, action, entity_type, entity_id, reason, ip_address, created_at
       FROM admin_audit_logs ${where}
       ORDER BY created_at DESC LIMIT $${params.length}`,
      params
    );
    return res.rows;
  }

  static async getSystemHealth(user) {
    const r = String(user.role || '').toLowerCase();
    if (!EXECUTIVE_ROLES.has(r)) {
      throw ApiError.forbidden('System Health diagnostics require Chairman or Super Admin access.');
    }

    const started = Date.now();
    let dbOk = false;
    let dbTime = null;
    let migrationsCount = 0;
    let latestMigration = null;

    try {
      const [pingRes, migRes] = await Promise.all([
        db.query(`SELECT NOW() AS db_time`),
        db.query(`SELECT name, applied_at FROM _migrations ORDER BY id DESC LIMIT 1`).catch(() => ({ rows: [] })),
      ]);
      const cntRes = await db.query(`SELECT COUNT(*)::int AS cnt FROM _migrations`).catch(() => ({ rows: [{ cnt: 0 }] }));
      dbOk = true;
      dbTime = pingRes.rows[0]?.db_time;
      migrationsCount = cntRes.rows[0]?.cnt || 0;
      latestMigration = migRes.rows[0] || null;
    } catch {
      dbOk = false;
    }

    const dbLatencyMs = Date.now() - started;

    return {
      status: dbOk ? 'operational' : 'degraded',
      checkedAt: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      services: [
        { name: 'Backend REST API', status: 'operational', latencyMs: dbLatencyMs, detail: `Node ${process.version}` },
        { name: 'PostgreSQL Database', status: dbOk ? 'operational' : 'down', latencyMs: dbLatencyMs, detail: dbTime ? `Verified query OK` : 'Ping failed' },
        { name: 'Object Storage Service', status: env.SUPABASE_URL ? 'configured' : 'local_fallback', detail: `Bucket: ${env.STORAGE_BUCKET}` },
        { name: 'Transactional Email Service', status: env.BREVO_API_KEY || env.BREVO_SMTP_KEY ? 'configured' : 'not_configured', detail: 'SMTP / API adapter check' },
        { name: 'Payment Gateway (Razorpay)', status: env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET ? 'configured' : 'not_configured', detail: 'Credential presence verified without exposing keys' },
      ],
      migrations: {
        totalApplied: migrationsCount,
        latestMigration: latestMigration?.name || null,
        latestAppliedAt: latestMigration?.applied_at || null,
      },
    };
  }
}
