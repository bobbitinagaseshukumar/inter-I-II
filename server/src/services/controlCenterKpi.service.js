import { db } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { cache } from '../utils/cache.js';
import { ROLES } from '../config/roles.js';

const EXECUTIVE_ROLES = new Set([ROLES.CHAIRMAN, ROLES.SUPER_ADMIN]);

/**
 * Resolve date preset (today, yesterday, this_week, this_month, current_academic_year, previous_academic_year, custom)
 * into deterministic SQL date window [startDate, endDate] and academicYear context.
 */
export async function resolveReportingPeriod(filters = {}) {
  const preset = String(filters.preset || filters.datePreset || 'current_academic_year').toLowerCase();
  const ayRes = await db.query(
    `SELECT id, name, code, start_date, end_date, is_current
     FROM academic_years
     ORDER BY is_current DESC, start_date DESC`
  );
  const years = ayRes.rows || [];
  const currentAy = years.find((y) => y.is_current) || years[0] || null;
  const previousAy = years.find((y) => y.id !== currentAy?.id) || null;

  const today = new Date();
  const fmt = (d) => d.toISOString().slice(0, 10);

  if (preset === 'today') {
    const t = fmt(today);
    return { preset, startDate: t, endDate: t, academicYearId: currentAy?.id || null, label: `Today (${t})` };
  }
  if (preset === 'yesterday') {
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    const d = fmt(y);
    return { preset, startDate: d, endDate: d, academicYearId: currentAy?.id || null, label: `Yesterday (${d})` };
  }
  if (preset === 'this_week') {
    const start = new Date(today);
    const day = start.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diff);
    return { preset, startDate: fmt(start), endDate: fmt(today), academicYearId: currentAy?.id || null, label: `This Week (${fmt(start)} to ${fmt(today)})` };
  }
  if (preset === 'this_month') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { preset, startDate: fmt(start), endDate: fmt(today), academicYearId: currentAy?.id || null, label: `This Month (${fmt(start)} to ${fmt(today)})` };
  }
  if (preset === 'previous_academic_year' && previousAy) {
    return {
      preset,
      startDate: previousAy.start_date ? fmt(new Date(previousAy.start_date)) : '2025-06-01',
      endDate: previousAy.end_date ? fmt(new Date(previousAy.end_date)) : '2026-05-31',
      academicYearId: previousAy.id,
      label: `Academic Year ${previousAy.name}`,
    };
  }
  if (preset === 'custom' && filters.startDate && filters.endDate) {
    return {
      preset,
      startDate: String(filters.startDate).slice(0, 10),
      endDate: String(filters.endDate).slice(0, 10),
      academicYearId: filters.academicYearId ? parseInt(filters.academicYearId, 10) : (currentAy?.id || null),
      label: `Custom Range (${String(filters.startDate).slice(0, 10)} to ${String(filters.endDate).slice(0, 10)})`,
    };
  }

  return {
    preset: 'current_academic_year',
    startDate: currentAy?.start_date ? fmt(new Date(currentAy.start_date)) : `${today.getFullYear()}-01-01`,
    endDate: currentAy?.end_date ? fmt(new Date(currentAy.end_date)) : fmt(today),
    academicYearId: filters.academicYearId ? parseInt(filters.academicYearId, 10) : (currentAy?.id || null),
    label: currentAy ? `Academic Year ${currentAy.name}` : 'Current Academic Year',
    academicYears: years,
  };
}

export function canAccessDashboardKey(userRole, dashboardKey) {
  const role = String(userRole || '').toLowerCase();
  if (EXECUTIVE_ROLES.has(role)) return true;

  const matrix = {
    chairman: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN],
    principal: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL],
    accountant: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.ACCOUNTANT],
    academic_coordinator: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMIN_STAFF, ROLES.DEPARTMENT_HEAD],
    department_head: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.DEPARTMENT_HEAD],
    hr_admin: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.HR_ADMIN],
    admission_staff: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMISSION_STAFF],
    librarian: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.LIBRARIAN, ROLES.ASSISTANT_LIBRARIAN],
    inventory_admin: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.INVENTORY_ADMIN, ROLES.LAB_STAFF],
    transport_admin: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.TRANSPORT_ADMIN],
    faculty: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.DEPARTMENT_HEAD],
    general_admin: [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMIN_STAFF],
  };

  return (matrix[dashboardKey] || []).includes(role);
}

async function resolveUserDepartmentScope(user) {
  const res = await db.query(
    `SELECT COALESCE(fp.department_id, emp.department_id) AS dept_id
     FROM users u
     LEFT JOIN faculty_profiles fp ON fp.user_id = u.id AND fp.is_deleted = FALSE
     LEFT JOIN hr_employee_profiles emp ON emp.user_id = u.id AND emp.is_archived = FALSE
     WHERE u.id = $1
     LIMIT 1`,
    [user.id]
  );
  if (res.rows[0]?.dept_id) return parseInt(res.rows[0].dept_id, 10);

  const headRes = await db.query(
    `SELECT d.id FROM departments d
     JOIN faculty_profiles fp ON fp.id = d.head_faculty_id
     WHERE fp.user_id = $1 LIMIT 1`,
    [user.id]
  ).catch(() => ({ rows: [] }));
  return headRes.rows[0]?.id ? parseInt(headRes.rows[0].id, 10) : null;
}

export class ControlCenterKpiService {
  static async getKpiCatalog(userRole) {
    const role = String(userRole || '').toLowerCase();
    const res = await db.query(
      `SELECT kpi_key, metric_name, business_definition, source_module, source_fields, calculation_method, display_format, refresh_strategy, allowed_roles
       FROM dashboard_kpi_definitions
       WHERE is_active = TRUE
       ORDER BY kpi_key ASC`
    );
    if (EXECUTIVE_ROLES.has(role)) return res.rows;
    return res.rows.filter((r) => Array.isArray(r.allowed_roles) && r.allowed_roles.includes(role));
  }

  static async computeDashboard(dashboardKey, user, filters = {}) {
    if (!canAccessDashboardKey(user.role, dashboardKey)) {
      throw ApiError.forbidden(`Role "${user.role}" is not authorized to access the ${dashboardKey} Control Center.`);
    }

    const period = await resolveReportingPeriod(filters);
    const branchId = filters.branchId ? parseInt(filters.branchId, 10) : null;
    let departmentId = filters.departmentId ? parseInt(filters.departmentId, 10) : null;

    // Department Head Strict Isolation Guard
    if (String(user.role).toLowerCase() === ROLES.DEPARTMENT_HEAD && dashboardKey === 'department_head') {
      const assignedDeptId = await resolveUserDepartmentScope(user);
      if (departmentId && assignedDeptId && departmentId !== assignedDeptId) {
        throw ApiError.forbidden('Department Heads can only view metrics for their assigned department.');
      }
      departmentId = assignedDeptId || departmentId;
    }

    const cacheKey = `cc_${dashboardKey}_${period.preset}_${period.startDate}_${period.endDate}_${branchId || 'all'}_${departmentId || 'all'}_${user.id}`;
    const cached = cache.get(cacheKey);
    if (cached && !filters.bypassCache) {
      return cached;
    }

    const [
      stuMetrics,
      facMetrics,
      stuAttMetrics,
      facAttMetrics,
      feeMetrics,
      expenseMetrics,
      examMetrics,
      admMetrics,
      libMetrics,
      invMetrics,
      trnMetrics,
      hrMetrics,
      eventsMetrics,
      approvalsSummary,
      alertsSummary,
      auditRes,
    ] = await Promise.all([
      this._queryStudentMetrics({ period, branchId, departmentId }),
      this._queryFacultyMetrics({ departmentId }),
      this._queryStudentAttendance({ period, branchId }),
      this._queryFacultyAttendance({ period, departmentId }),
      this._queryFeeMetrics({ period, branchId }),
      this._queryExpenseMetrics({ period, branchId, departmentId }),
      this._queryExamMetrics({ period, branchId }),
      this._queryAdmissionMetrics({ period, branchId }),
      this._queryLibraryMetrics(),
      this._queryInventoryMetrics({ branchId, departmentId }),
      this._queryTransportMetrics(),
      this._queryHrMetrics({ departmentId }),
      this._queryEventsAndWebsiteMetrics({ departmentId }),
      this._queryPendingApprovalsCount(user.role),
      this._queryOpenAlertsCount(),
      EXECUTIVE_ROLES.has(String(user.role).toLowerCase()) || String(user.role).toLowerCase() === ROLES.PRINCIPAL
        ? db.query(`SELECT id, actor_name, actor_role, action, entity_type, entity_id, reason, created_at FROM admin_audit_logs ORDER BY created_at DESC LIMIT 12`)
        : Promise.resolve({ rows: [] }),
    ]);

    const baseMeta = {
      dashboardKey,
      generatedAt: new Date().toISOString(),
      period,
      filtersApplied: { branchId, departmentId },
    };

    let payload;
    if (dashboardKey === 'chairman') {
      payload = {
        ...baseMeta,
        kpis: {
          activeStudents: stuMetrics.activeStudents,
          newAdmissions: admMetrics.approvedOrEnrolled,
          activeFaculty: facMetrics.activeFaculty,
          totalEmployees: hrMetrics.activeEmployees,
          studentAttendancePct: stuAttMetrics.attendancePct,
          facultyAttendancePct: facAttMetrics.attendancePct,
          feeCollectionPeriod: feeMetrics.periodCollected,
          totalRevenueCollected: feeMetrics.totalCollectedAllTime,
          outstandingFees: feeMetrics.outstandingDue,
          concessionsApproved: feeMetrics.concessionsApproved,
          collegeExpensesPeriod: expenseMetrics.periodApprovedExpenses,
          budgetUtilizationPct: expenseMetrics.budgetUtilizationPct,
          netFinancialSurplusPeriod: Number(feeMetrics.periodCollected) - Number(expenseMetrics.periodPaidExpenses),
          examPassRatePct: examMetrics.passRatePct,
          admissionConversionPct: admMetrics.conversionPct,
          pendingApprovalsTotal: approvalsSummary.totalPending,
          criticalAlertsCount: alertsSummary.criticalOrHigh,
          openAlertsCount: alertsSummary.totalOpen,
        },
        strength: {
          branchWise: stuMetrics.branchWise,
          yearWise: stuMetrics.yearWise,
          sectionWise: stuMetrics.sectionWise,
        },
        attendance: { student: stuAttMetrics, faculty: facAttMetrics },
        finance: { fees: feeMetrics, expenses: expenseMetrics },
        academics: { exams: examMetrics, branchesCount: stuMetrics.branchWise.length },
        admissions: admMetrics,
        infrastructure: { library: libMetrics, inventory: invMetrics, transport: trnMetrics },
        hr: hrMetrics,
        campus: eventsMetrics,
        approvalsSummary,
        alertsSummary,
        recentActivity: auditRes.rows,
      };
    } else if (dashboardKey === 'principal') {
      // Principal receives operational & academic authority without unrestricted budget/confidential HR salary tables
      payload = {
        ...baseMeta,
        kpis: {
          activeStudents: stuMetrics.activeStudents,
          studentAttendancePct: stuAttMetrics.attendancePct,
          studentsAbsentCount: stuAttMetrics.absentCount,
          facultyAttendancePct: facAttMetrics.attendancePct,
          facultyAbsentCount: facAttMetrics.absentCount,
          activeFaculty: facMetrics.activeFaculty,
          upcomingExamsCount: examMetrics.upcomingCount,
          publishedPassRatePct: examMetrics.passRatePct,
          pendingAdmissions: admMetrics.pendingCount,
          pendingStudentLeaves: approvalsSummary.byCategory.studentLeaves || 0,
          pendingFacultyLeaves: approvalsSummary.byCategory.facultyLeaves || 0,
          pendingTimetableChanges: approvalsSummary.byCategory.timetableChanges || 0,
          unresolvedComplaints: eventsMetrics.openComplaints,
          feeCollectionSummary: feeMetrics.periodCollected,
          outstandingFeeSummary: feeMetrics.outstandingDue,
          openAlertsCount: alertsSummary.totalOpen,
        },
        attendance: { student: stuAttMetrics, faculty: facAttMetrics },
        strength: { branchWise: stuMetrics.branchWise, yearWise: stuMetrics.yearWise, sectionWise: stuMetrics.sectionWise },
        academics: { exams: examMetrics },
        admissions: admMetrics,
        approvalsSummary,
        alertsSummary,
        upcomingEvents: eventsMetrics.upcomingEvents,
      };
    } else if (dashboardKey === 'accountant') {
      payload = {
        ...baseMeta,
        kpis: {
          periodFeeCollections: feeMetrics.periodCollected,
          onlineCollections: feeMetrics.byMode.online || 0,
          cashCollections: feeMetrics.byMode.cash || 0,
          bankUpiCollections: (feeMetrics.byMode.upi || 0) + (feeMetrics.byMode.bank_transfer || 0) + (feeMetrics.byMode.cheque || 0) + (feeMetrics.byMode.dd || 0),
          outstandingFees: feeMetrics.outstandingDue,
          concessionsApproved: feeMetrics.concessionsApproved,
          pendingPaymentVerifications: approvalsSummary.byCategory.paymentVerifications || 0,
          approvedExpensesPeriod: expenseMetrics.periodApprovedExpenses,
          paidExpensesPeriod: expenseMetrics.periodPaidExpenses,
          pendingExpenseProcessing: expenseMetrics.pendingProcessingCount,
          cashRegisterBalance: feeMetrics.cashRegisterBalance,
          budgetUtilizationPct: expenseMetrics.budgetUtilizationPct,
        },
        finance: { fees: feeMetrics, expenses: expenseMetrics },
      };
    } else if (dashboardKey === 'academic_coordinator') {
      const timetableStats = await this._queryTimetableCoverage();
      payload = {
        ...baseMeta,
        kpis: {
          activeStudents: stuMetrics.activeStudents,
          activeFaculty: facMetrics.activeFaculty,
          studentAttendancePct: stuAttMetrics.attendancePct,
          publishedPassRatePct: examMetrics.passRatePct,
          upcomingExamsCount: examMetrics.upcomingCount,
          scheduledPeriodsCount: timetableStats.totalPeriods,
          unscheduledSubjectsCount: timetableStats.unscheduledSubjects,
          pendingTimetableChanges: approvalsSummary.byCategory.timetableChanges || 0,
        },
        strength: { branchWise: stuMetrics.branchWise, sectionWise: stuMetrics.sectionWise },
        attendance: { student: stuAttMetrics },
        academics: { exams: examMetrics, timetable: timetableStats },
      };
    } else if (dashboardKey === 'department_head') {
      payload = {
        ...baseMeta,
        departmentScopeId: departmentId,
        kpis: {
          departmentFacultyCount: facMetrics.activeFaculty,
          departmentAssetsCount: invMetrics.totalAssets,
          facultyAttendancePct: facAttMetrics.attendancePct,
          studentAttendancePct: stuAttMetrics.attendancePct,
          departmentEmployees: hrMetrics.activeEmployees,
          openAlertsCount: alertsSummary.totalOpen,
        },
        attendance: { student: stuAttMetrics, faculty: facAttMetrics },
        departmentFacultyList: facMetrics.facultyList,
        upcomingEvents: eventsMetrics.upcomingEvents,
      };
    } else if (dashboardKey === 'hr_admin') {
      // Excludes salary totals cleanly from general summaries while keeping HR workflow pipeline accurate
      payload = {
        ...baseMeta,
        kpis: {
          activeEmployees: hrMetrics.activeEmployees,
          activeVacancies: hrMetrics.openVacancies,
          recruitmentApplications: hrMetrics.totalApplications,
          pendingInterviews: hrMetrics.pendingInterviews,
          contractsExpiring30Days: hrMetrics.expiringContracts,
          pendingResignations: hrMetrics.pendingResignations,
          facultyAttendancePct: facAttMetrics.attendancePct,
          pendingFacultyLeaves: approvalsSummary.byCategory.facultyLeaves || 0,
        },
        hr: hrMetrics,
        attendance: { faculty: facAttMetrics },
      };
    } else if (dashboardKey === 'admission_staff') {
      payload = {
        ...baseMeta,
        kpis: {
          activeCampaigns: admMetrics.activeCampaigns,
          totalApplications: admMetrics.totalApplications,
          pendingApplications: admMetrics.pendingCount,
          approvedOrEnrolled: admMetrics.approvedOrEnrolled,
          rejectedApplications: admMetrics.rejectedCount,
          waitlistedApplications: admMetrics.waitlistedCount,
          conversionPct: admMetrics.conversionPct,
          totalSeatCapacity: admMetrics.totalSeatCapacity,
        },
        admissions: admMetrics,
      };
    } else if (dashboardKey === 'librarian') {
      payload = {
        ...baseMeta,
        kpis: libMetrics,
        library: libMetrics,
      };
    } else if (dashboardKey === 'inventory_admin') {
      payload = {
        ...baseMeta,
        kpis: {
          totalAssets: invMetrics.totalAssets,
          availableStockItems: invMetrics.totalStockSkus,
          lowStockAlerts: invMetrics.lowStockCount,
          pendingPurchaseRequests: invMetrics.pendingPurchaseRequests,
          maintenanceDueCount: invMetrics.maintenanceOpen,
          damagedOrLostAssets: invMetrics.damagedOrLost,
        },
        inventory: invMetrics,
      };
    } else if (dashboardKey === 'transport_admin') {
      payload = {
        ...baseMeta,
        kpis: trnMetrics,
        transport: trnMetrics,
      };
    } else {
      // Faculty or General Admin
      const facOwn = await this._queryFacultyOwnScope(user.id);
      payload = {
        ...baseMeta,
        kpis: {
          assignedSections: facOwn.assignedSections,
          assignedSubjects: facOwn.assignedSubjects,
          studentAttendancePct: stuAttMetrics.attendancePct,
          upcomingExamsCount: examMetrics.upcomingCount,
          upcomingEventsCount: eventsMetrics.upcomingEvents.length,
        },
        facultyAssignments: facOwn.items,
        upcomingEvents: eventsMetrics.upcomingEvents,
      };
    }

    cache.set(cacheKey, payload, 45_000);
    return payload;
  }

  static async _queryStudentMetrics({ period, branchId, departmentId }) {
    const conds = [`sp.is_deleted = FALSE`, `COALESCE(sp.status, 'Active') = 'Active'`];
    const params = [];
    if (branchId) {
      params.push(branchId);
      conds.push(`se.branch_id = $${params.length}`);
    }
    if (departmentId) {
      params.push(departmentId);
      conds.push(`b.department_id = $${params.length}`);
    }

    const ayCond = period.academicYearId ? `AND se.academic_year_id = ${parseInt(period.academicYearId, 10)}` : '';

    const [totRes, brRes, yrRes, secRes] = await Promise.all([
      db.query(
        `SELECT COUNT(DISTINCT sp.id)::int AS active_students
         FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id ${ayCond}
         LEFT JOIN branches b ON b.id = se.branch_id
         WHERE ${conds.join(' AND ')}`,
        params
      ),
      db.query(
        `SELECT b.id, b.code, b.name, COALESCE(b.seat_capacity, 120)::int AS seat_capacity,
                COUNT(DISTINCT sp.id)::int AS student_count
         FROM branches b
         LEFT JOIN student_enrollments se ON se.branch_id = b.id ${ayCond}
         LEFT JOIN student_profiles sp ON sp.id = se.student_id AND sp.is_deleted = FALSE AND COALESCE(sp.status, 'Active') = 'Active'
         WHERE b.is_deleted = FALSE AND b.is_active = TRUE
         GROUP BY b.id, b.code, b.name, b.seat_capacity
         ORDER BY b.id ASC`
      ),
      db.query(
        `SELECT y.id, y.name, COUNT(DISTINCT sp.id)::int AS student_count
         FROM years y
         LEFT JOIN student_enrollments se ON se.year_id = y.id ${ayCond}
         LEFT JOIN student_profiles sp ON sp.id = se.student_id AND sp.is_deleted = FALSE
         GROUP BY y.id, y.name
         ORDER BY y.id ASC`
      ).catch(() => ({ rows: [] })),
      db.query(
        `SELECT s.id, s.name AS section_name, b.code AS branch_code, y.name AS year_name,
                COUNT(DISTINCT sp.id)::int AS student_count
         FROM sections s
         LEFT JOIN branches b ON b.id = s.branch_id
         LEFT JOIN years y ON y.id = s.year_id
         LEFT JOIN student_enrollments se ON se.section_id = s.id ${ayCond}
         LEFT JOIN student_profiles sp ON sp.id = se.student_id AND sp.is_deleted = FALSE
         WHERE s.is_active = TRUE AND COALESCE(s.is_deleted, FALSE) = FALSE
         GROUP BY s.id, s.name, b.code, y.name
         ORDER BY b.code ASC, y.id ASC, s.name ASC
         LIMIT 25`
      ).catch(() => ({ rows: [] })),
    ]);

    return {
      activeStudents: totRes.rows[0]?.active_students || 0,
      branchWise: brRes.rows,
      yearWise: yrRes.rows,
      sectionWise: secRes.rows,
    };
  }

  static async _queryFacultyMetrics({ departmentId }) {
    const params = [];
    const conds = [`fp.is_deleted = FALSE`, `fp.is_active = TRUE`];
    if (departmentId) {
      params.push(departmentId);
      conds.push(`fp.department_id = $${params.length}`);
    }
    const res = await db.query(
      `SELECT fp.id, fp.employee_code, fp.first_name, fp.last_name, fp.designation, d.name AS department_name
       FROM faculty_profiles fp
       LEFT JOIN departments d ON d.id = fp.department_id
       WHERE ${conds.join(' AND ')}
       ORDER BY fp.first_name ASC`,
      params
    );
    return {
      activeFaculty: res.rows.length,
      facultyList: res.rows.slice(0, 20),
    };
  }

  static async _queryStudentAttendance({ period, branchId }) {
    const params = [period.startDate, period.endDate];
    let branchFilter = '';
    if (branchId) {
      params.push(branchId);
      branchFilter = `AND ats.branch_id = $${params.length}`;
    }
    const res = await db.query(
      `SELECT
         COUNT(*)::int AS total_records,
         COUNT(*) FILTER (WHERE ar.status IN ('present', 'late', 'excused', 'on_duty'))::int AS present_count,
         COUNT(*) FILTER (WHERE ar.status = 'absent')::int AS absent_count,
         COUNT(*) FILTER (WHERE ar.status = 'late')::int AS late_count
       FROM attendance_records ar
       JOIN attendance_sessions ats ON ats.id = ar.session_id
       WHERE ats.session_date::date BETWEEN $1::date AND $2::date ${branchFilter}`,
      params
    ).catch(() => ({ rows: [{ total_records: 0, present_count: 0, absent_count: 0, late_count: 0 }] }));

    const row = res.rows[0] || {};
    const total = row.total_records || 0;
    const present = row.present_count || 0;
    return {
      totalRecords: total,
      presentCount: present,
      absentCount: row.absent_count || 0,
      lateCount: row.late_count || 0,
      attendancePct: total > 0 ? Math.round((present / total) * 1000) / 10 : null,
    };
  }

  static async _queryFacultyAttendance({ period, departmentId }) {
    const params = [period.startDate, period.endDate];
    let deptFilter = '';
    if (departmentId) {
      params.push(departmentId);
      deptFilter = `AND fp.department_id = $${params.length}`;
    }
    const res = await db.query(
      `SELECT
         COUNT(*)::int AS total_records,
         COUNT(*) FILTER (WHERE fa.status IN ('Present', 'Late', 'Half Day'))::int AS present_count,
         COUNT(*) FILTER (WHERE fa.status IN ('Absent', 'On Leave'))::int AS absent_count
       FROM faculty_attendance fa
       JOIN faculty_profiles fp ON fp.id = fa.faculty_id
       WHERE fa.attendance_date::date BETWEEN $1::date AND $2::date ${deptFilter}`,
      params
    ).catch(() => ({ rows: [{ total_records: 0, present_count: 0, absent_count: 0 }] }));

    const row = res.rows[0] || {};
    const total = row.total_records || 0;
    const present = row.present_count || 0;
    return {
      totalRecords: total,
      presentCount: present,
      absentCount: row.absent_count || 0,
      attendancePct: total > 0 ? Math.round((present / total) * 1000) / 10 : null,
    };
  }

  static async _queryFeeMetrics({ period, branchId }) {
    const params = [period.startDate, period.endDate];
    let branchAccFilter = '';
    if (branchId) {
      params.push(branchId);
      branchAccFilter = `AND se.branch_id = $${params.length}`;
    }

    const [periodPayRes, modeRes, accRes, cashRes, recentRes] = await Promise.all([
      db.query(
        `SELECT COALESCE(SUM(p.amount), 0)::numeric(14,2) AS period_collected,
                COUNT(*)::int AS tx_count
         FROM payments p
         WHERE p.status IN ('success', 'completed', 'paid', 'verified')
           AND p.transaction_date::date BETWEEN $1::date AND $2::date`,
        [period.startDate, period.endDate]
      ),
      db.query(
        `SELECT LOWER(COALESCE(p.payment_mode, 'online')) AS mode,
                COALESCE(SUM(p.amount), 0)::numeric(14,2) AS total
         FROM payments p
         WHERE p.status IN ('success', 'completed', 'paid', 'verified')
           AND p.transaction_date::date BETWEEN $1::date AND $2::date
         GROUP BY LOWER(COALESCE(p.payment_mode, 'online'))`,
        [period.startDate, period.endDate]
      ),
      db.query(
        `SELECT
           COALESCE(SUM(sfa.net_payable), 0)::numeric(14,2) AS net_payable,
           COALESCE(SUM(sfa.total_paid), 0)::numeric(14,2) AS total_paid_all_time,
           COALESCE(SUM(sfa.balance_due), 0)::numeric(14,2) AS balance_due,
           COALESCE(SUM(sfa.concession_amount), 0)::numeric(14,2) AS concessions
         FROM student_fee_accounts sfa
         LEFT JOIN student_enrollments se ON se.student_id = sfa.student_id
         WHERE 1=1 ${branchId ? `AND se.branch_id = $1` : ''}`,
        branchId ? [branchId] : []
      ),
      db.query(
        `SELECT COALESCE(SUM(CASE WHEN movement_type IN ('collection','opening','deposit_in') THEN amount WHEN movement_type IN ('bank_deposit','expense_payout','withdrawal') THEN -amount ELSE 0 END), 0)::numeric(14,2) AS cash_balance
         FROM cash_movements`
      ).catch(() => ({ rows: [{ cash_balance: 0 }] })),
      db.query(
        `SELECT p.id, p.amount, p.payment_mode, p.status, p.transaction_date,
                sp.first_name || ' ' || sp.last_name AS student_name, sp.admission_number
         FROM payments p
         LEFT JOIN student_profiles sp ON sp.id = p.student_id
         ORDER BY p.transaction_date DESC LIMIT 10`
      ),
    ]);

    const byMode = Object.fromEntries(modeRes.rows.map((r) => [r.mode, Number(r.total || 0)]));
    const acc = accRes.rows[0] || {};
    return {
      periodCollected: Number(periodPayRes.rows[0]?.period_collected || 0),
      periodTxCount: periodPayRes.rows[0]?.tx_count || 0,
      byMode,
      totalAssignedNet: Number(acc.net_payable || 0),
      totalCollectedAllTime: Number(acc.total_paid_all_time || 0),
      outstandingDue: Number(acc.balance_due || 0),
      concessionsApproved: Number(acc.concessions || 0),
      cashRegisterBalance: Number(cashRes.rows[0]?.cash_balance || 0),
      recentTransactions: recentRes.rows,
    };
  }

  static async _queryExpenseMetrics({ period, branchId, departmentId }) {
    const params = [period.startDate, period.endDate];
    const conds = [`er.expense_date::date BETWEEN $1::date AND $2::date`];
    if (branchId) {
      params.push(branchId);
      conds.push(`er.branch_id = $${params.length}`);
    }
    if (departmentId) {
      params.push(departmentId);
      conds.push(`er.department_id = $${params.length}`);
    }

    const [expRes, budRes, catRes] = await Promise.all([
      db.query(
        `SELECT
           COALESCE(SUM(CASE WHEN er.approval_status = 'approved' THEN COALESCE(er.approved_amount, er.estimated_amount) ELSE 0 END), 0)::numeric(14,2) AS approved_total,
           COALESCE(SUM(er.paid_amount), 0)::numeric(14,2) AS paid_total,
           COUNT(*) FILTER (WHERE er.approval_status = 'approved' AND er.payment_status IN ('unpaid', 'partially_paid'))::int AS pending_processing
         FROM expense_requests er
         WHERE ${conds.join(' AND ')}`,
        params
      ),
      db.query(
        `SELECT COALESCE(SUM(allocated_amount), 0)::numeric(14,2) AS allocated
         FROM expense_budgets
         WHERE status = 'active'`
      ).catch(() => ({ rows: [{ allocated: 0 }] })),
      db.query(
        `SELECT COALESCE(ec.name, 'Uncategorized') AS category_name,
                COALESCE(SUM(COALESCE(er.approved_amount, er.estimated_amount)), 0)::numeric(14,2) AS total_amount
         FROM expense_requests er
         LEFT JOIN expense_categories ec ON ec.id = er.category_id
         WHERE er.approval_status = 'approved' AND ${conds.join(' AND ')}
         GROUP BY COALESCE(ec.name, 'Uncategorized')
         ORDER BY total_amount DESC LIMIT 8`,
        params
      ).catch(() => ({ rows: [] })),
    ]);

    const approved = Number(expRes.rows[0]?.approved_total || 0);
    const paid = Number(expRes.rows[0]?.paid_total || 0);
    const allocated = Number(budRes.rows[0]?.allocated || 0);

    return {
      periodApprovedExpenses: approved,
      periodPaidExpenses: paid,
      pendingProcessingCount: expRes.rows[0]?.pending_processing || 0,
      totalAllocatedBudget: allocated,
      budgetUtilizationPct: allocated > 0 ? Math.round((approved / allocated) * 1000) / 10 : null,
      byCategory: catRes.rows.map((r) => ({ category: r.category_name, amount: Number(r.total_amount || 0) })),
    };
  }

  static async _queryExamMetrics({ period, branchId }) {
    const params = [];
    let branchCond = '';
    if (branchId) {
      params.push(branchId);
      branchCond = `AND ser.branch_id = $${params.length}`;
    }

    const [resStats, upcomingRes] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*)::int AS total_results,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(ser.result_status, '')) = 'PASS')::int AS pass_count,
           ROUND(AVG(ser.percentage), 1) AS avg_percentage
         FROM student_exam_results ser
         WHERE ser.is_published = TRUE ${branchCond}`,
        params
      ).catch(() => ({ rows: [{ total_results: 0, pass_count: 0, avg_percentage: null }] })),
      db.query(
        `SELECT id, name, start_date, end_date, status
         FROM examinations
         WHERE COALESCE(start_date, CURRENT_DATE) >= CURRENT_DATE - INTERVAL '7 days'
         ORDER BY start_date ASC LIMIT 6`
      ).catch(() => ({ rows: [] })),
    ]);

    const r = resStats.rows[0] || {};
    const tot = r.total_results || 0;
    return {
      totalPublishedResults: tot,
      passRatePct: tot > 0 ? Math.round(((r.pass_count || 0) / tot) * 1000) / 10 : null,
      avgPercentage: r.avg_percentage !== null ? Number(r.avg_percentage) : null,
      upcomingCount: upcomingRes.rows.length,
      upcomingExams: upcomingRes.rows,
    };
  }

  static async _queryAdmissionMetrics({ period, branchId }) {
    const params = [];
    let branchCond = '';
    if (branchId) {
      params.push(branchId);
      branchCond = `AND aa.target_branch_id = $${params.length}`;
    }

    const [appRes, campRes] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE status IN ('submitted', 'under_review', 'documents_pending'))::int AS pending_count,
           COUNT(*) FILTER (WHERE status IN ('approved', 'enrolled', 'offered'))::int AS approved_or_enrolled,
           COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected_count,
           COUNT(*) FILTER (WHERE status = 'waitlisted')::int AS waitlisted_count
         FROM admission_applications aa
         WHERE 1=1 ${branchCond}`,
        params
      ),
      db.query(
        `SELECT
           (SELECT COUNT(*)::int FROM admission_campaigns WHERE COALESCE(status, 'active') IN ('active','open','published')) AS active_campaigns,
           (SELECT COALESCE(SUM(seat_capacity), 0)::int FROM branches WHERE is_deleted = FALSE AND is_active = TRUE) AS seat_capacity`
      ).catch(() => ({ rows: [{ active_campaigns: 0, seat_capacity: 0 }] })),
    ]);

    const a = appRes.rows[0] || {};
    const c = campRes.rows[0] || {};
    const tot = a.total || 0;
    return {
      totalApplications: tot,
      pendingCount: a.pending_count || 0,
      approvedOrEnrolled: a.approved_or_enrolled || 0,
      rejectedCount: a.rejected_count || 0,
      waitlistedCount: a.waitlisted_count || 0,
      conversionPct: tot > 0 ? Math.round(((a.approved_or_enrolled || 0) / tot) * 1000) / 10 : null,
      activeCampaigns: c.active_campaigns || 0,
      totalSeatCapacity: c.seat_capacity || 0,
    };
  }

  static async _queryLibraryMetrics() {
    const res = await db.query(`
      SELECT
        (SELECT COUNT(*)::int FROM library_books WHERE COALESCE(is_archived, FALSE) = FALSE) AS total_titles,
        (SELECT COUNT(*)::int FROM library_book_copies WHERE COALESCE(is_deleted, FALSE) = FALSE) AS total_copies,
        (SELECT COUNT(*)::int FROM library_book_copies WHERE COALESCE(is_deleted, FALSE) = FALSE AND status = 'available') AS available_copies,
        (SELECT COUNT(*)::int FROM library_loans WHERE status IN ('active', 'overdue')) AS issued_books,
        (SELECT COUNT(*)::int FROM library_loans WHERE status = 'overdue' OR (status = 'active' AND due_date < NOW())) AS overdue_books,
        (SELECT COUNT(*)::int FROM library_reservations WHERE status IN ('requested', 'queued', 'available_for_collection')) AS reservations,
        (SELECT COUNT(*)::int FROM library_book_copies WHERE status IN ('lost', 'damaged')) AS lost_or_damaged,
        (SELECT COALESCE(SUM(balance_amount), 0)::numeric(12,2) FROM library_fines WHERE status IN ('unpaid', 'partially_paid')) AS unpaid_fines
    `).catch(() => ({ rows: [{}] }));

    const r = res.rows[0] || {};
    return {
      totalTitles: r.total_titles || 0,
      totalCopies: r.total_copies || 0,
      availableCopies: r.available_copies || 0,
      issuedBooks: r.issued_books || 0,
      overdueBooks: r.overdue_books || 0,
      activeReservations: r.reservations || 0,
      lostOrDamaged: r.lost_or_damaged || 0,
      unpaidFines: Number(r.unpaid_fines || 0),
    };
  }

  static async _queryInventoryMetrics({ branchId, departmentId }) {
    const params = [];
    const conds = [];
    if (branchId) {
      params.push(branchId);
      conds.push(`branch_id = $${params.length}`);
    }
    if (departmentId) {
      params.push(departmentId);
      conds.push(`department_id = $${params.length}`);
    }
    const whereAssets = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const res = await db.query(
      `SELECT
        (SELECT COUNT(*)::int FROM inventory_assets ${whereAssets}) AS total_assets,
        (SELECT COUNT(*)::int FROM inventory_assets ${whereAssets ? `${whereAssets} AND` : 'WHERE'} status IN ('damaged', 'lost')) AS damaged_or_lost,
        (SELECT COUNT(*)::int FROM inventory_stock_items) AS total_stock_skus,
        (SELECT COUNT(*)::int FROM inventory_stock_items WHERE current_quantity <= reorder_level) AS low_stock_count,
        (SELECT COUNT(*)::int FROM inventory_purchase_requests WHERE status IN ('submitted', 'dept_approved', 'principal_approved', 'chairman_approved')) AS pending_purchase_requests,
        (SELECT COUNT(*)::int FROM inventory_asset_maintenance WHERE status IN ('scheduled', 'in_progress')) AS maintenance_open`,
      params
    ).catch(() => ({ rows: [{}] }));

    const r = res.rows[0] || {};
    return {
      totalAssets: r.total_assets || 0,
      damagedOrLost: r.damaged_or_lost || 0,
      totalStockSkus: r.total_stock_skus || 0,
      lowStockCount: r.low_stock_count || 0,
      pendingPurchaseRequests: r.pending_purchase_requests || 0,
      maintenanceOpen: r.maintenance_open || 0,
    };
  }

  static async _queryTransportMetrics() {
    const res = await db.query(`
      SELECT
        (SELECT COUNT(*)::int FROM transport_routes WHERE COALESCE(status, 'active') = 'active') AS active_routes,
        (SELECT COUNT(*)::int FROM transport_vehicles WHERE COALESCE(status, 'active') = 'active') AS active_vehicles,
        (SELECT COUNT(*)::int FROM transport_student_assignments WHERE COALESCE(status, 'active') = 'active') AS active_allocations
    `).catch(() => ({ rows: [{ active_routes: 0, active_vehicles: 0, active_allocations: 0 }] }));
    return res.rows[0] || { active_routes: 0, active_vehicles: 0, active_allocations: 0 };
  }

  static async _queryHrMetrics({ departmentId }) {
    const params = [];
    const empFilter = departmentId ? `AND department_id = $1` : '';
    if (departmentId) params.push(departmentId);

    const res = await db.query(
      `SELECT
        (SELECT COUNT(*)::int FROM hr_employee_profiles WHERE is_archived = FALSE AND employment_status IN ('Active','Probation','On Leave') ${empFilter}) AS active_employees,
        (SELECT COUNT(*)::int FROM hr_job_vacancies WHERE status IN ('open', 'published')) AS open_vacancies,
        (SELECT COUNT(*)::int FROM hr_job_applications) AS total_applications,
        (SELECT COUNT(*)::int FROM hr_interviews WHERE status IN ('scheduled', 'pending')) AS pending_interviews,
        (SELECT COUNT(*)::int FROM hr_employment_contracts WHERE end_date IS NOT NULL AND end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '30 days') AS expiring_contracts,
        (SELECT COUNT(*)::int FROM hr_resignation_requests WHERE status IN ('submitted','manager_reviewed','hr_validated','principal_reviewed')) AS pending_resignations`,
      params
    ).catch(() => ({ rows: [{}] }));

    const r = res.rows[0] || {};
    return {
      activeEmployees: r.active_employees || 0,
      openVacancies: r.open_vacancies || 0,
      totalApplications: r.total_applications || 0,
      pendingInterviews: r.pending_interviews || 0,
      expiringContracts: r.expiring_contracts || 0,
      pendingResignations: r.pending_resignations || 0,
    };
  }

  static async _queryEventsAndWebsiteMetrics({ departmentId }) {
    const [evRes, compRes, cmsRes] = await Promise.all([
      db.query(
        `SELECT id, title, category, venue, start_date, end_date
         FROM events
         WHERE end_date >= CURRENT_TIMESTAMP - INTERVAL '1 day'
         ORDER BY start_date ASC LIMIT 6`
      ).catch(() => ({ rows: [] })),
      db.query(`SELECT COUNT(*)::int AS cnt FROM complaints WHERE status IN ('submitted','under_review','assigned','in_progress','open','reopened')`).catch(() => ({ rows: [{ cnt: 0 }] })),
      db.query(`SELECT COUNT(*) FILTER (WHERE status = 'PUBLISHED')::int AS published_pages, COUNT(*) FILTER (WHERE status = 'SUBMITTED')::int AS pending_pages FROM website_pages`).catch(() => ({ rows: [{ published_pages: 0, pending_pages: 0 }] })),
    ]);
    return {
      upcomingEvents: evRes.rows,
      openComplaints: compRes.rows[0]?.cnt || 0,
      websitePublishedPages: cmsRes.rows[0]?.published_pages || 0,
      websitePendingPages: cmsRes.rows[0]?.pending_pages || 0,
    };
  }

  static async _queryTimetableCoverage() {
    const res = await db.query(`
      SELECT
        (SELECT COUNT(*)::int FROM timetable_entries WHERE COALESCE(is_active, TRUE) = TRUE) AS total_periods,
        (SELECT COUNT(*)::int FROM subjects s WHERE COALESCE(s.is_active, TRUE) = TRUE AND NOT EXISTS (SELECT 1 FROM timetable_entries te WHERE te.subject_id = s.id AND COALESCE(te.is_active, TRUE) = TRUE)) AS unscheduled_subjects
    `).catch(() => ({ rows: [{ total_periods: 0, unscheduled_subjects: 0 }] }));
    return {
      totalPeriods: res.rows[0]?.total_periods || 0,
      unscheduledSubjects: res.rows[0]?.unscheduled_subjects || 0,
    };
  }

  static async _queryFacultyOwnScope(userId) {
    const res = await db.query(
      `SELECT fa.id, b.code AS branch_code, y.name AS year_name, sec.name AS section_name, sub.name AS subject_name, fa.is_class_teacher
       FROM faculty_assignments fa
       JOIN faculty_profiles fp ON fp.id = fa.faculty_id
       LEFT JOIN branches b ON b.id = fa.branch_id
       LEFT JOIN years y ON y.id = fa.year_id
       LEFT JOIN sections sec ON sec.id = fa.section_id
       LEFT JOIN subjects sub ON sub.id = fa.subject_id
       WHERE fp.user_id = $1`,
      [userId]
    ).catch(() => ({ rows: [] }));

    return {
      assignedSections: new Set(res.rows.map((r) => r.section_name).filter(Boolean)).size,
      assignedSubjects: new Set(res.rows.map((r) => r.subject_name).filter(Boolean)).size,
      items: res.rows,
    };
  }

  static async _queryPendingApprovalsCount(userRole) {
    const [adm, profCorr, stuLeaves, facLeaves, ttReq, expReq, purReq, cmsPages, resig, payProof] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS c FROM admission_applications WHERE status IN ('submitted','under_review','documents_pending')`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM student_profile_change_requests WHERE status = 'pending'`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM student_leave_requests WHERE status = 'pending'`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM faculty_leave_requests WHERE status = 'PENDING'`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM timetable_change_requests WHERE status IN ('pending','submitted')`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM expense_requests WHERE approval_status IN ('pending_chairman','pending_principal')`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM inventory_purchase_requests WHERE status IN ('submitted','dept_approved','principal_approved','chairman_approved')`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM website_pages WHERE status = 'SUBMITTED'`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM hr_resignation_requests WHERE status IN ('submitted','manager_reviewed','hr_validated','principal_reviewed')`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM payments WHERE status IN ('pending','verification_pending')`).catch(() => ({ rows: [{ c: 0 }] })),
    ]);

    const byCategory = {
      admissions: adm.rows[0]?.c || 0,
      studentProfileCorrections: profCorr.rows[0]?.c || 0,
      studentLeaves: stuLeaves.rows[0]?.c || 0,
      facultyLeaves: facLeaves.rows[0]?.c || 0,
      timetableChanges: ttReq.rows[0]?.c || 0,
      expenses: expReq.rows[0]?.c || 0,
      purchases: purReq.rows[0]?.c || 0,
      websitePages: cmsPages.rows[0]?.c || 0,
      resignations: resig.rows[0]?.c || 0,
      paymentVerifications: payProof.rows[0]?.c || 0,
    };

    const role = String(userRole || '').toLowerCase();
    let totalPending = 0;
    if (EXECUTIVE_ROLES.has(role)) {
      totalPending = Object.values(byCategory).reduce((a, b) => a + b, 0);
    } else if (role === ROLES.PRINCIPAL) {
      totalPending =
        byCategory.admissions +
        byCategory.studentProfileCorrections +
        byCategory.studentLeaves +
        byCategory.facultyLeaves +
        byCategory.timetableChanges +
        byCategory.websitePages;
    } else if (role === ROLES.ACCOUNTANT) {
      totalPending = byCategory.paymentVerifications;
    }

    return { totalPending, byCategory };
  }

  static async _queryOpenAlertsCount() {
    const res = await db.query(
      `SELECT
         COUNT(*) FILTER (WHERE status NOT IN ('resolved','dismissed'))::int AS total_open,
         COUNT(*) FILTER (WHERE status NOT IN ('resolved','dismissed') AND severity IN ('critical','high'))::int AS critical_high
       FROM dashboard_alerts`
    ).catch(() => ({ rows: [{ total_open: 0, critical_high: 0 }] }));
    return {
      totalOpen: res.rows[0]?.total_open || 0,
      criticalOrHigh: res.rows[0]?.critical_high || 0,
    };
  }

  static async getAnalyticsSeries(user, filters = {}) {
    const period = await resolveReportingPeriod(filters);
    const branchId = filters.branchId ? parseInt(filters.branchId, 10) : null;

    const [feeMonthly, expenseMonthly, branchStrength, expenseCategories, libraryStats] = await Promise.all([
      db.query(
        `SELECT TO_CHAR(DATE_TRUNC('month', transaction_date), 'YYYY-MM') AS month,
                COALESCE(SUM(amount), 0)::numeric(14,2) AS amount
         FROM payments
         WHERE status IN ('success','completed','paid','verified')
           AND transaction_date::date BETWEEN $1::date AND $2::date
         GROUP BY DATE_TRUNC('month', transaction_date)
         ORDER BY DATE_TRUNC('month', transaction_date) ASC`,
        [period.startDate, period.endDate]
      ),
      db.query(
        `SELECT TO_CHAR(DATE_TRUNC('month', expense_date), 'YYYY-MM') AS month,
                COALESCE(SUM(COALESCE(approved_amount, estimated_amount)), 0)::numeric(14,2) AS amount
         FROM expense_requests
         WHERE approval_status = 'approved'
           AND expense_date::date BETWEEN $1::date AND $2::date
         GROUP BY DATE_TRUNC('month', expense_date)
         ORDER BY DATE_TRUNC('month', expense_date) ASC`,
        [period.startDate, period.endDate]
      ),
      this._queryStudentMetrics({ period, branchId, departmentId: null }),
      this._queryExpenseMetrics({ period, branchId, departmentId: null }),
      this._queryLibraryMetrics(),
    ]);

    return {
      period,
      feeCollectionTrend: feeMonthly.rows.map((r) => ({ month: r.month, amount: Number(r.amount) })),
      expenseTrend: expenseMonthly.rows.map((r) => ({ month: r.month, amount: Number(r.amount) })),
      branchDistribution: branchStrength.branchWise,
      yearDistribution: branchStrength.yearWise,
      expenseCategories: expenseCategories.byCategory,
      librarySummary: libraryStats,
    };
  }

  static async compareEntities(user, { mode = 'branches', leftId, rightId }) {
    if (mode === 'branches') {
      const branches = await db.query(`SELECT id, code, name, seat_capacity FROM branches WHERE is_deleted = FALSE ORDER BY id ASC`);
      const left = branches.rows.find((b) => String(b.id) === String(leftId)) || branches.rows[0];
      const right = branches.rows.find((b) => String(b.id) === String(rightId)) || branches.rows[1] || branches.rows[0];
      if (!left || !right) return { mode, items: [] };

      const period = await resolveReportingPeriod({});
      const [leftData, rightData] = await Promise.all([
        this.computeDashboard('chairman', user, { branchId: left.id, preset: period.preset, bypassCache: true }),
        this.computeDashboard('chairman', user, { branchId: right.id, preset: period.preset, bypassCache: true }),
      ]);
      return {
        mode,
        period,
        left: { entity: left, metrics: leftData.kpis },
        right: { entity: right, metrics: rightData.kpis },
      };
    }

    // Default: compare current academic year vs previous academic year
    const [cur, prev] = await Promise.all([
      this.computeDashboard('chairman', user, { preset: 'current_academic_year', bypassCache: true }),
      this.computeDashboard('chairman', user, { preset: 'previous_academic_year', bypassCache: true }),
    ]);
    return {
      mode: 'academic_years',
      left: { label: cur.period.label, period: cur.period, metrics: cur.kpis },
      right: { label: prev.period.label, period: prev.period, metrics: prev.kpis },
    };
  }

  static async getWidgetPreferences(dashboardKey, user) {
    if (!canAccessDashboardKey(user.role, dashboardKey)) {
      throw ApiError.forbidden('Unauthorized dashboard customization target');
    }
    const [cfgRes, prefRes] = await Promise.all([
      db.query(`SELECT dashboard_key, title, description, default_widgets, default_date_preset FROM dashboard_configurations WHERE dashboard_key = $1`, [dashboardKey]),
      db.query(`SELECT widgets_layout, saved_filters, default_date_preset FROM dashboard_widget_preferences WHERE user_id = $1 AND dashboard_key = $2`, [user.id, dashboardKey]),
    ]);
    const cfg = cfgRes.rows[0] || { dashboard_key: dashboardKey, default_widgets: [], default_date_preset: 'current_academic_year' };
    const pref = prefRes.rows[0] || null;
    return {
      dashboardKey,
      allowedWidgets: cfg.default_widgets || [],
      widgetsLayout: pref?.widgets_layout?.length ? pref.widgets_layout : cfg.default_widgets || [],
      savedFilters: pref?.saved_filters || {},
      defaultDatePreset: pref?.default_date_preset || cfg.default_date_preset,
    };
  }

  static async saveWidgetPreferences(dashboardKey, user, { widgetsLayout, savedFilters, defaultDatePreset }) {
    if (!canAccessDashboardKey(user.role, dashboardKey)) {
      throw ApiError.forbidden('Unauthorized dashboard customization target');
    }
    const cfgRes = await db.query(`SELECT default_widgets FROM dashboard_configurations WHERE dashboard_key = $1`, [dashboardKey]);
    const allowedSet = new Set(cfgRes.rows[0]?.default_widgets || []);
    // Enforce backend permission guard: reject/strip any widget not allowed on this dashboard role
    const safeLayout = Array.isArray(widgetsLayout) ? widgetsLayout.filter((w) => allowedSet.has(w)) : [];

    const res = await db.query(
      `INSERT INTO dashboard_widget_preferences (user_id, dashboard_key, widgets_layout, saved_filters, default_date_preset, updated_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (user_id, dashboard_key)
       DO UPDATE SET widgets_layout = EXCLUDED.widgets_layout,
                     saved_filters = EXCLUDED.saved_filters,
                     default_date_preset = EXCLUDED.default_date_preset,
                     updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [user.id, dashboardKey, JSON.stringify(safeLayout), JSON.stringify(savedFilters || {}), defaultDatePreset || 'current_academic_year']
    );
    return res.rows[0];
  }
}
