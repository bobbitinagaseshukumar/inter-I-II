/**
 * Controller for Advanced Fee Collection, Student Ledgers, Cash Registers,
 * Section-Wise Fees, UTR Verification, and Chairman Financial Supervision
 */

import { AdvancedAccountingService } from '../services/advancedAccounting.service.js';
import { FeeService, toSafeDecimal } from '../services/fee.service.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

export const advancedAccountingController = {

  // ==========================================
  // ACCOUNTANT DASHBOARD & MANAGEMENT
  // ==========================================
  async getAccountantDashboard(req, res, next) {
    try {
      const data = await AdvancedAccountingService.getAccountantDashboard(req.user?.id);
      res.json({
        success: true,
        statusCode: 200,
        message: 'Accountant dashboard statistics retrieved successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  },

  async searchStudentsForFee(req, res, next) {
    try {
      const { query: searchQuery, branchId, sectionId, academicYearId, limit = 20, offset = 0 } = req.query;
      const { query: dbQuery, isConfigured } = await import('../database/index.js');
      
      if (!isConfigured()) {
        return res.json({
          success: true,
          statusCode: 200,
          data: {
            students: [
              { id: '1', admission_number: 'ADM-2026-001', roll_number: '101', first_name: 'Rahul', last_name: 'Sharma', branch_code: 'MPC', section_name: 'A', total_fee: 45000, balance_due: 15000 },
              { id: '2', admission_number: 'ADM-2026-002', roll_number: '102', first_name: 'Priya', last_name: 'Reddy', branch_code: 'BIPC', section_name: 'A', total_fee: 48000, balance_due: 0 },
            ],
            total: 2,
          }
        });
      }

      let sql = `
        SELECT sp.id, sp.admission_number, sp.roll_number, sp.first_name, sp.last_name,
               sp.profile_photo_url, sp.primary_phone, sp.college_email,
               b.name as branch_name, b.code as branch_code,
               sec.name as section_name, y.name as year_name,
               COALESCE(sfa.total_fee, 0) as total_fee,
               COALESCE(sfa.concession_amount, 0) as concession_amount,
               COALESCE(sfa.net_payable, 0) as net_payable,
               COALESCE(sfa.total_paid, 0) as total_paid,
               COALESCE(sfa.balance_due, 0) as balance_due,
               COALESCE(sfa.payment_status, 'unpaid') as payment_status
        FROM student_profiles sp
        LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
        LEFT JOIN branches b ON se.branch_id = b.id
        LEFT JOIN sections sec ON se.section_id = sec.id
        LEFT JOIN years y ON se.year_id = y.id
        LEFT JOIN student_fee_accounts sfa ON sfa.student_id = sp.id
        WHERE 1=1
      `;
      const params = [];

      if (branchId) {
        params.push(branchId);
        sql += ` AND se.branch_id = $${params.length}`;
      }
      if (sectionId) {
        params.push(sectionId);
        sql += ` AND se.section_id = $${params.length}`;
      }
      if (academicYearId) {
        params.push(academicYearId);
        sql += ` AND se.academic_year_id = $${params.length}`;
      }
      if (searchQuery && searchQuery.trim()) {
        params.push(`%${searchQuery.trim()}%`);
        sql += ` AND (sp.first_name ILIKE $${params.length} OR sp.last_name ILIKE $${params.length} OR sp.admission_number ILIKE $${params.length} OR sp.roll_number ILIKE $${params.length})`;
      }

      sql += ' ORDER BY sp.admission_number ASC';
      params.push(Number(limit), Number(offset));
      sql += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

      const resStudents = await dbQuery(sql, params);
      res.json({
        success: true,
        statusCode: 200,
        data: {
          students: resStudents.rows,
          total: resStudents.rows.length,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // ==========================================
  // STUDENT FEE LEDGER & AGREEMENTS
  // ==========================================
  async getStudentFeeLedger(req, res, next) {
    try {
      const { studentId } = req.params;
      const isParent = req.user?.role === 'parent';
      const parentUserId = isParent ? req.user.id : null;

      const data = await AdvancedAccountingService.getStudentFeeLedger(studentId, parentUserId);
      res.json({
        success: true,
        statusCode: 200,
        message: 'Student fee ledger retrieved successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  },

  async createAdmissionAgreement(req, res, next) {
    try {
      const data = req.body;
      data.principalUserId = req.user?.id;
      const agreement = await AdvancedAccountingService.createOrUpdateStudentFeeAgreement(data);
      res.status(201).json({
        success: true,
        statusCode: 201,
        message: 'Student individual fee agreement recorded successfully',
        data: agreement,
      });
    } catch (err) {
      next(err);
    }
  },

  async getStudentAgreement(req, res, next) {
    try {
      const { studentId } = req.params;
      const data = await AdvancedAccountingService.getStudentFeeAgreement(studentId);
      res.json({
        success: true,
        statusCode: 200,
        data,
      });
    } catch (err) {
      next(err);
    }
  },

  // ==========================================
  // SECTION-WISE FEE ASSIGNMENTS
  // ==========================================
  async previewSectionFeeAssignment(req, res, next) {
    try {
      const { feeHeadId, academicYearId, branchId, yearId, sectionId, amountPerStudent } = req.body;
      const preview = await AdvancedAccountingService.previewSectionFeeAssignment({
        feeHeadId,
        academicYearId,
        branchId,
        yearId,
        sectionId,
        amountPerStudent,
      });
      res.json({
        success: true,
        statusCode: 200,
        message: 'Section fee assignment preview calculated',
        data: preview,
      });
    } catch (err) {
      next(err);
    }
  },

  async createSectionFeeAssignment(req, res, next) {
    try {
      const data = req.body;
      data.principalUserId = req.user?.id;
      const result = await AdvancedAccountingService.createSectionFeeAssignment(data);
      res.status(201).json({
        success: true,
        statusCode: 201,
        message: result.message,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },

  // ==========================================
  // CASH COLLECTION & CASH REGISTER
  // ==========================================
  async collectCashPayment(req, res, next) {
    try {
      const data = req.body;
      data.accountantUserId = req.user?.id;
      const result = await AdvancedAccountingService.collectCashPayment(data);
      res.status(201).json({
        success: true,
        statusCode: 201,
        message: result.message,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },

  async getCashRegister(req, res, next) {
    try {
      const register = await AdvancedAccountingService.getOpenCashRegister(req.user?.id);
      res.json({
        success: true,
        statusCode: 200,
        data: register,
      });
    } catch (err) {
      next(err);
    }
  },

  async recordCashDeposit(req, res, next) {
    try {
      const data = req.body;
      data.accountantUserId = req.user?.id;
      const result = await AdvancedAccountingService.recordCashDeposit(data);
      res.status(201).json({
        success: true,
        statusCode: 201,
        message: result.message,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },

  // ==========================================
  // OFFLINE UTR PAYMENTS & PROOFS
  // ==========================================
  async submitOfflinePayment(req, res, next) {
    try {
      const data = req.body;
      data.parentUserId = req.user?.id;
      const submission = await AdvancedAccountingService.submitOfflinePayment(data);
      res.status(201).json({
        success: true,
        statusCode: 201,
        message: submission.message,
        data: submission,
      });
    } catch (err) {
      next(err);
    }
  },

  async getOfflineSubmissions(req, res, next) {
    try {
      const { status, search, limit, offset, studentId } = req.query;
      const data = await AdvancedAccountingService.getOfflineSubmissions({
        status,
        search,
        limit: Number(limit) || 20,
        offset: Number(offset) || 0,
        studentId,
      });
      res.json({
        success: true,
        statusCode: 200,
        data,
      });
    } catch (err) {
      next(err);
    }
  },

  async verifyOfflinePayment(req, res, next) {
    try {
      const { id } = req.params;
      const { notes } = req.body;
      const result = await AdvancedAccountingService.verifyOfflinePayment({
        submissionId: id,
        accountantUserId: req.user?.id,
        notes,
      });
      res.json({
        success: true,
        statusCode: 200,
        message: result.message,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },

  async rejectOfflinePayment(req, res, next) {
    try {
      const { id } = req.params;
      const { rejectionReason } = req.body;
      const result = await AdvancedAccountingService.rejectOfflinePayment({
        submissionId: id,
        accountantUserId: req.user?.id,
        rejectionReason,
      });
      res.json({
        success: true,
        statusCode: 200,
        message: result.message,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },

  // ==========================================
  // RECEIPTS & VERIFICATION
  // ==========================================
  async getReceiptDetails(req, res, next) {
    try {
      const { id } = req.params;
      const receipt = await AdvancedAccountingService.getReceiptDetails(id);
      res.json({
        success: true,
        statusCode: 200,
        data: receipt,
      });
    } catch (err) {
      next(err);
    }
  },

  // ==========================================
  // CHAIRMAN & PRINCIPAL FINANCIAL OVERVIEWS
  // ==========================================
  async getChairmanOverview(req, res, next) {
    try {
      const overview = await AdvancedAccountingService.getChairmanFinancialOverview();
      res.json({
        success: true,
        statusCode: 200,
        message: 'Chairman financial overview retrieved',
        data: overview,
      });
    } catch (err) {
      next(err);
    }
  },

  async getPrincipalOverview(req, res, next) {
    try {
      const overview = await AdvancedAccountingService.getChairmanFinancialOverview();
      res.json({
        success: true,
        statusCode: 200,
        message: 'Principal financial control data retrieved',
        data: overview,
      });
    } catch (err) {
      next(err);
    }
  },

  // ==========================================
  // CUSTOM FIELDS
  // ==========================================
  async getCustomFields(req, res, next) {
    try {
      const fields = await AdvancedAccountingService.getCustomFieldDefinitions();
      res.json({
        success: true,
        statusCode: 200,
        data: fields,
      });
    } catch (err) {
      next(err);
    }
  },

  async createCustomField(req, res, next) {
    try {
      const data = req.body;
      data.userId = req.user?.id;
      const field = await AdvancedAccountingService.createCustomFieldDefinition(data);
      res.status(201).json({
        success: true,
        statusCode: 201,
        message: 'Custom financial field created successfully',
        data: field,
      });
    } catch (err) {
      next(err);
    }
  },

  async getMyStudentsForFee(req, res, next) {
    try {
      const students = await AdvancedAccountingService.getMyStudentsForFee(req.user);
      res.json({
        success: true,
        statusCode: 200,
        data: { students },
      });
    } catch (err) {
      next(err);
    }
  },

  async getPaymentGatewayConfig(req, res, next) {
    try {
      const config = await AdvancedAccountingService.getPaymentGatewayConfig();
      res.json({
        success: true,
        statusCode: 200,
        data: config,
      });
    } catch (err) {
      next(err);
    }
  },

  async getAllTransactions(req, res, next) {
    try {
      const data = await AdvancedAccountingService.getAllTransactions(req.query);
      res.json({
        success: true,
        statusCode: 200,
        data,
      });
    } catch (err) {
      next(err);
    }
  },

  async getFinancialReports(req, res, next) {
    try {
      const data = await AdvancedAccountingService.getFinancialReports();
      res.json({
        success: true,
        statusCode: 200,
        data,
      });
    } catch (err) {
      next(err);
    }
  },
};

export default advancedAccountingController;
