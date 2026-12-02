import { Router } from 'express';
import { z } from 'zod';
import { ExpenseV2Controller } from '../controllers/expense/expenseControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { validateRequest } from '../middleware/validate.js';
import {
  expenseCategorySchema,
  vendorCreateSchema,
  expenseRequestCreateSchema,
  expenseApprovalSchema,
  vendorInvoiceSchema,
  expensePaymentSchema,
  recurringTemplateSchema,
  budgetCreateSchema,
  reconciliationMarkSchema,
  expenseSettingsSchema,
} from '../validators/expense.schemas.js';
import { ROLES } from '../config/roles.js';

const router = Router();
const validateBody = (schema) => validateRequest(z.object({ body: schema }));

const requireInternalStaff = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ACCOUNTANT, ROLES.FACULTY),
];
const requireExpenseAdmin = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ACCOUNTANT),
];
const requireApprover = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];
const requireChairmanOnly = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];
const requireDisburser = [
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

router.get('/v2/reference-options', ...requireInternalStaff, ExpenseV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireExpenseAdmin, ExpenseV2Controller.getOverview);

router.get('/v2/categories', ...requireInternalStaff, ExpenseV2Controller.listCategories);
router.post('/v2/categories', ...requireApprover, validateBody(expenseCategorySchema), ExpenseV2Controller.createCategory);
router.put('/v2/categories/:id', ...requireApprover, validateBody(expenseCategorySchema), ExpenseV2Controller.updateCategory);

router.get('/v2/vendors', ...requireExpenseAdmin, ExpenseV2Controller.listVendors);
router.post('/v2/vendors', ...requireExpenseAdmin, validateBody(vendorCreateSchema), ExpenseV2Controller.createVendor);
router.put('/v2/vendors/:id', ...requireExpenseAdmin, validateBody(vendorCreateSchema), ExpenseV2Controller.updateVendor);

router.get('/v2/requests', ...requireInternalStaff, ExpenseV2Controller.listRequests);
router.post('/v2/requests', ...requireInternalStaff, validateBody(expenseRequestCreateSchema), ExpenseV2Controller.createRequest);
router.post('/v2/requests/:id/decision', ...requireApprover, validateBody(expenseApprovalSchema), ExpenseV2Controller.decideApproval);

router.get('/v2/invoices', ...requireExpenseAdmin, ExpenseV2Controller.listInvoices);
router.post('/v2/invoices', ...requireInternalStaff, validateBody(vendorInvoiceSchema), ExpenseV2Controller.uploadInvoice);

router.get('/v2/payable-requests', ...requireDisburser, ExpenseV2Controller.listPayableRequests);
router.get('/v2/payments', ...requireExpenseAdmin, ExpenseV2Controller.listPayments);
router.post('/v2/payments', ...requireDisburser, enforceIdempotency(), validateBody(expensePaymentSchema), ExpenseV2Controller.processPayment);
router.post('/v2/payments/:id/reverse', ...requireChairmanOnly, ExpenseV2Controller.reversePayment);
router.get('/v2/vouchers', ...requireExpenseAdmin, ExpenseV2Controller.listVouchers);

router.get('/v2/recurring', ...requireExpenseAdmin, ExpenseV2Controller.listRecurring);
router.post('/v2/recurring', ...requireApprover, validateBody(recurringTemplateSchema), ExpenseV2Controller.createRecurring);
router.post('/v2/recurring/:id/generate', ...requireApprover, ExpenseV2Controller.generateRecurringDraft);

router.get('/v2/budgets', ...requireExpenseAdmin, ExpenseV2Controller.listBudgets);
router.post('/v2/budgets', ...requireChairmanOnly, validateBody(budgetCreateSchema), ExpenseV2Controller.createBudget);

router.get('/v2/salaries', ...requireDisburser, ExpenseV2Controller.getSalaryIntegration);
router.get('/v2/ledger', ...requireExpenseAdmin, ExpenseV2Controller.listLedger);
router.post('/v2/reconciliation', ...requireDisburser, validateBody(reconciliationMarkSchema), ExpenseV2Controller.markReconciliation);
router.get('/v2/reports', ...requireExpenseAdmin, ExpenseV2Controller.getReports);
router.put('/v2/settings', ...requireChairmanOnly, validateBody(expenseSettingsSchema), ExpenseV2Controller.updateSettings);
router.get('/v2/activity', ...requireChairmanOnly, ExpenseV2Controller.listActivity);

export default router;
