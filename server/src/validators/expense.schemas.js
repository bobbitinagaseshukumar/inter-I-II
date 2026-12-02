import { z } from 'zod';

const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optNum = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().nullable().optional());
const optStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const expenseCategorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(50),
  description: optStr,
  budgetGroup: z.string().trim().max(80).optional().default('Operational'),
  requiresChairmanApproval: z.boolean().optional().default(false),
  allowRecurring: z.boolean().optional().default(true),
  isSalaryCategory: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

export const vendorCreateSchema = z.object({
  vendorName: z.string().trim().min(2).max(150),
  vendorType: z.string().trim().max(60).optional().default('Supplier'),
  businessName: optStr,
  contactPerson: optStr,
  phone: optStr,
  email: optStr,
  address: optStr,
  taxGstNumber: optStr,
  bankName: optStr,
  bankAccountNumber: optStr,
  ifscCode: optStr,
  paymentTerms: optStr,
  supportingDocUrl: optStr,
  isActive: z.boolean().optional().default(true),
});

export const expenseRequestCreateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: optStr,
  expenseType: z.enum(['one_time', 'recurring', 'purchase', 'maintenance', 'reimbursement', 'emergency']).default('one_time'),
  priority: z.enum(['normal', 'high', 'urgent', 'emergency']).default('normal'),
  categoryId: z.coerce.number().int().positive(),
  vendorId: optStr,
  academicYearId: optInt,
  branchId: optInt,
  departmentId: optInt,
  expenseDate: optStr,
  requiredDate: optStr,
  estimatedAmount: z.coerce.number().positive().max(50000000),
  paymentPreference: z.enum(['cash', 'bank_transfer', 'upi', 'cheque', 'other']).optional().default('bank_transfer'),
  supportingDocUrl: optStr,
  remarks: optStr,
  isEmergency: z.boolean().optional().default(false),
  emergencyReason: optStr,
  saveAsDraft: z.boolean().optional().default(false),
  items: z
    .array(
      z.object({
        itemName: z.string().trim().min(1).max(150),
        description: optStr,
        quantity: z.coerce.number().positive().default(1),
        unit: z.string().trim().max(40).optional().default('pcs'),
        estimatedUnitPrice: z.coerce.number().min(0),
        taxAmount: z.coerce.number().min(0).optional().default(0),
      })
    )
    .optional()
    .default([]),
});

export const expenseApprovalSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT', 'RETURN', 'REQUEST_DOCS', 'POST_REVIEW']),
  approvedAmount: optNum,
  remarks: optStr,
});

export const vendorInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(2).max(100),
  vendorId: z.string().uuid(),
  expenseRequestId: optStr,
  categoryId: optInt,
  invoiceDate: optStr,
  dueDate: optStr,
  invoiceAmount: z.coerce.number().positive().max(50000000),
  taxAmount: z.coerce.number().min(0).optional().default(0),
  documentUrl: optStr,
  fileMetadataId: optStr,
  notes: optStr,
});

export const expensePaymentSchema = z.object({
  expenseRequestId: z.string().uuid(),
  vendorInvoiceId: optStr,
  payeeName: z.string().trim().min(2).max(150),
  amount: z.coerce.number().positive().max(50000000),
  paymentMethod: z.enum(['cash', 'bank_transfer', 'upi', 'cheque', 'other']),
  paymentDate: optStr,
  transactionReference: optStr,
  proofDocUrl: optStr,
  remarks: optStr,
});

export const recurringTemplateSchema = z.object({
  templateName: z.string().trim().min(2).max(150),
  categoryId: z.coerce.number().int().positive(),
  vendorId: optStr,
  branchId: optInt,
  departmentId: optInt,
  expectedAmount: z.coerce.number().positive(),
  frequency: z.enum(['weekly', 'monthly', 'quarterly', 'annual']).default('monthly'),
  startDate: optStr,
  endDate: optStr,
  nextDueDate: optStr,
  requiresApproval: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
});

export const budgetCreateSchema = z.object({
  budgetName: z.string().trim().min(2).max(150),
  academicYearId: optInt,
  financialYear: z.string().trim().max(20).optional().default('2026-27'),
  branchId: optInt,
  departmentId: optInt,
  categoryId: optInt,
  allocatedAmount: z.coerce.number().positive().max(500000000),
  effectiveDate: optStr,
  endDate: optStr,
  alertThresholdPct1: z.coerce.number().int().min(10).max(100).optional().default(70),
  alertThresholdPct2: z.coerce.number().int().min(10).max(100).optional().default(90),
  blockOnExceed: z.boolean().optional().default(false),
});

export const reconciliationMarkSchema = z.object({
  expensePaymentId: z.string().uuid(),
  reconciliationStatus: z.enum(['reconciled', 'discrepancy_flagged', 'correction_requested']),
  expectedAmount: optNum,
  actualAmount: optNum,
  remarks: optStr,
});

export const expenseSettingsSchema = z.object({
  principalApprovalLimit: z.coerce.number().min(0).optional(),
  emergencySpendingLimit: z.coerce.number().min(0).optional(),
  allowAccountantSelfApproval: z.boolean().optional(),
  blockExpenseOverBudget: z.boolean().optional(),
  requireInvoiceAboveAmount: z.coerce.number().min(0).optional(),
  budgetAlertPct1: z.coerce.number().int().min(10).max(100).optional(),
  budgetAlertPct2: z.coerce.number().int().min(10).max(100).optional(),
});
