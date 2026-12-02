import { z } from 'zod';

const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optNum = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().nullable().optional());
const optStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const feeCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().min(2).max(50),
  description: optStr,
  defaultAmount: z.coerce.number().min(0).max(5000000).default(0),
  isMandatory: z.boolean().optional().default(true),
  isRefundable: z.boolean().optional().default(false),
  installmentsAllowed: z.boolean().optional().default(true),
  paymentFrequency: z.enum(['annual', 'term', 'monthly', 'one_time']).optional().default('annual'),
  applicableBranchIds: z.array(z.coerce.number().int()).optional().default([]),
  applicableYearIds: z.array(z.coerce.number().int()).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

export const feeStructureSchema = z.object({
  name: z.string().trim().min(3).max(120),
  code: optStr,
  academicYearId: z.coerce.number().int().positive(),
  branchId: z.coerce.number().int().positive(),
  yearId: z.coerce.number().int().positive(),
  sectionId: optInt,
  installmentsAllowed: z.coerce.number().int().min(1).max(12).optional().default(3),
  installmentPlanType: z.string().trim().max(50).optional().default('standard_3'),
  effectiveDate: optStr,
  description: optStr,
  status: z.enum(['draft', 'active', 'archived']).optional().default('active'),
  items: z
    .array(
      z.object({
        feeHeadId: z.coerce.number().int().positive(),
        amount: z.coerce.number().min(0).max(5000000),
        isOptional: z.boolean().optional().default(false),
      })
    )
    .min(1),
});

export const copyFeeStructureSchema = z.object({
  targetAcademicYearId: z.coerce.number().int().positive(),
  activateImmediately: z.boolean().optional().default(false),
  reviewed: z.boolean().optional().default(false),
});

export const agreementCreateSchema = z.object({
  studentId: z.string().uuid(),
  academicYearId: optInt,
  feeStructureId: optInt,
  admissionApplicationId: optStr,
  negotiatedAdmissionFee: z.coerce.number().min(0).default(0),
  negotiatedTuitionFee: z.coerce.number().min(0).default(0),
  otherAgreedCharges: z.coerce.number().min(0).default(0),
  concessionAmount: z.coerce.number().min(0).default(0),
  scholarshipAmount: z.coerce.number().min(0).default(0),
  additionalCharges: z.coerce.number().min(0).default(0),
  finalAgreedAmount: z.coerce.number().positive(),
  initialPaymentAmount: z.coerce.number().min(0).default(0),
  concessionReason: optStr,
  specialTerms: optStr,
  discussionDate: optStr,
  agreementValidUntil: optStr,
  supportingDocUrl: optStr,
  allowedPaymentMethods: z.array(z.string()).optional().default(['online', 'cash', 'upi', 'bank_transfer']),
  parentConfirmed: z.boolean().optional().default(false),
  items: z
    .array(
      z.object({
        feeHeadId: optInt,
        categoryName: z.string().trim().min(1).max(120),
        standardAmount: z.coerce.number().min(0).default(0),
        agreedAmount: z.coerce.number().min(0),
        concessionAmount: z.coerce.number().min(0).default(0),
        notes: optStr,
      })
    )
    .optional()
    .default([]),
  installments: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(100),
        amount: z.coerce.number().positive(),
        dueDate: z.string().min(8),
        isInitialPayment: z.boolean().optional().default(false),
      })
    )
    .optional()
    .default([]),
  submitForApproval: z.boolean().optional().default(false),
});

export const agreementUpdateSchema = z.object({
  finalAgreedAmount: z.coerce.number().positive(),
  concessionAmount: z.coerce.number().min(0).default(0),
  scholarshipAmount: z.coerce.number().min(0).default(0),
  additionalCharges: z.coerce.number().min(0).default(0),
  changeReason: z.string().trim().min(4).max(600),
  specialTerms: optStr,
  installments: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(100),
        amount: z.coerce.number().positive(),
        dueDate: z.string().min(8),
      })
    )
    .optional(),
});

export const agreementWorkflowSchema = z.object({
  action: z.enum(['SUBMIT', 'APPROVE', 'REJECT', 'SHARE_WITH_PARENT', 'PARENT_ACCEPT', 'CANCEL']),
  notes: optStr,
});

export const installmentsConfigureSchema = z.object({
  studentId: z.string().uuid(),
  academicYearId: optInt,
  installments: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(100),
        amount: z.coerce.number().positive(),
        dueDate: z.string().min(8),
        isInitialPayment: z.boolean().optional().default(false),
      })
    )
    .min(1),
});

export const paymentOrderCreateSchema = z.object({
  studentId: z.string().uuid(),
  installmentId: optInt,
  feeHeadId: optInt,
  amount: z.coerce.number().positive().max(5000000),
  paymentMethod: z.enum(['upi', 'debit_card', 'credit_card', 'netbanking', 'wallet']).optional().default('upi'),
});

export const paymentVerifySchema = z.object({
  razorpayOrderId: z.string().trim().min(4),
  razorpayPaymentId: z.string().trim().min(4),
  razorpaySignature: z.string().trim().min(8),
  studentId: z.string().uuid().optional(),
  installmentId: optInt,
  paymentMethod: z.string().trim().optional().default('upi'),
});

export const cashCollectionSchema = z.object({
  studentId: z.string().uuid(),
  feeHeadId: optInt,
  installmentId: optInt,
  payerName: z.string().trim().min(2).max(150),
  amountReceived: z.coerce.number().positive().max(5000000),
  remarks: optStr,
  supportingDocUrl: optStr,
  collectionTime: optStr,
});

export const openRegisterSchema = z.object({
  registerName: z.string().trim().min(2).max(100).optional().default('Main Fee Counter Register'),
  openingBalance: z.coerce.number().min(0).default(0),
  notes: optStr,
});

export const closeRegisterSchema = z.object({
  actualCountedCash: z.coerce.number().min(0),
  discrepancyReason: optStr,
  notes: optStr,
});

export const cashHandoverSchema = z.object({
  cashRegisterId: z.string().uuid(),
  recipientId: z.string().uuid().optional(),
  recipientName: z.string().trim().min(2).max(150),
  amount: z.coerce.number().positive(),
  cashCollectionIds: z.array(z.string().uuid()).optional().default([]),
  remarks: optStr,
  supportingDocUrl: optStr,
});

export const bankDepositSchema = z.object({
  cashRegisterId: z.string().uuid().optional(),
  bankName: z.string().trim().min(2).max(150),
  bankAccountNumber: z.string().trim().min(4).max(40),
  depositSlipNumber: z.string().trim().min(2).max(100),
  amount: z.coerce.number().positive(),
  depositDate: optStr,
  depositSlipUrl: optStr,
  cashCollectionIds: z.array(z.string().uuid()).optional().default([]),
  notes: optStr,
});

export const concessionCreateSchema = z.object({
  studentId: z.string().uuid(),
  scholarshipId: optInt,
  concessionName: z.string().trim().min(2).max(150),
  concessionType: z.enum(['merit_scholarship', 'need_based', 'management_waiver', 'special_concession', 'staff_child', 'scholarship']),
  amount: z.coerce.number().positive(),
  reason: z.string().trim().min(3).max(600),
  supportingDocUrl: optStr,
});

export const refundRequestSchema = z.object({
  studentId: z.string().uuid(),
  paymentId: z.string().uuid(),
  refundType: z.enum(['duplicate_payment', 'excess_payment', 'approved_fee_refund', 'admission_cancellation', 'other']),
  requestedAmount: z.coerce.number().positive(),
  reason: z.string().trim().min(4).max(600),
});

export const refundProcessSchema = z.object({
  refundChannel: z.enum(['razorpay_online', 'bank_transfer', 'cash', 'cheque']),
  transactionReference: z.string().trim().min(3).max(150),
});

export const lateFeeApplySchema = z.object({
  studentId: z.string().uuid(),
  installmentId: optInt,
  lateFeeAmount: optNum,
  reason: z.string().trim().min(3).max(400).optional().default('Late fee applied per overdue policy'),
});

export const reminderSendSchema = z.object({
  studentIds: z.array(z.string().uuid()).optional().default([]),
  reminderType: z.enum(['upcoming_due', 'due_today', 'overdue', 'offline_pending']).optional().default('overdue'),
  customMessage: optStr,
});

export const feeSettingsUpdateSchema = z.object({
  concessionChairmanApprovalThreshold: z.coerce.number().min(0).optional(),
  allowPrincipalDirectAgreementApproval: z.boolean().optional(),
  allowStudentOnlinePayment: z.boolean().optional(),
  allowAdvancePayment: z.boolean().optional(),
  allowMultiInstallmentAllocation: z.boolean().optional(),
  autoFlagDiscrepancy: z.boolean().optional(),
  reminderCooldownHours: z.coerce.number().int().min(1).max(720).optional(),
  activeGatewayProvider: z.enum(['razorpay', 'cashfree', 'payu', 'stripe']).optional(),
});
