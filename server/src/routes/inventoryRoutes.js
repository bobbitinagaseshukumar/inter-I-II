import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { InventoryV2Controller } from '../controllers/inventory/inventoryControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  invCategorySchema,
  invSubcategorySchema,
  invLocationSchema,
  invAssetSchema,
  assignAssetSchema,
  returnAssetSchema,
  transferAssetSchema,
  stockItemSchema,
  stockMoveSchema,
  invVendorSchema,
  purchaseRequestSchema,
  purchaseDecisionSchema,
  purchaseOrderSchema,
  goodsReceiptSchema,
  invInvoiceSchema,
  invMaintSchema,
  invMaintCompleteSchema,
  invDamageLostSchema,
  invDisposalSchema,
  invDisposalDecisionSchema,
  invAuditSchema,
  invAuditScanSchema,
  invSettingsSchema,
} from '../validators/inventory.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireAnyPortal = [
  authenticateToken,
  authorizeRole(
    ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.INVENTORY_ADMIN, ROLES.DEPARTMENT_HEAD,
    ROLES.FACULTY, ROLES.LAB_STAFF, ROLES.LIBRARIAN, ROLES.HOSTEL_ADMIN, ROLES.ACCOUNTANT, ROLES.ADMIN_STAFF, ROLES.STUDENT
  ),
];

const requireInvOps = [
  authenticateToken,
  authorizeRole(
    ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.INVENTORY_ADMIN,
    ROLES.DEPARTMENT_HEAD, ROLES.LAB_STAFF, ROLES.LIBRARIAN, ROLES.HOSTEL_ADMIN, ROLES.ADMIN_STAFF
  ),
];

const requireApprovers = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.DEPARTMENT_HEAD, ROLES.INVENTORY_ADMIN),
];

const requireExecutive = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

const requireFinance = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.INVENTORY_ADMIN, ROLES.ACCOUNTANT),
];

router.get('/v2/reference-options', ...requireAnyPortal, InventoryV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireInvOps, InventoryV2Controller.getOverview);

router.post('/v2/categories', ...requireExecutive, wrapBody(invCategorySchema), InventoryV2Controller.saveCategory);
router.post('/v2/subcategories', ...requireInvOps, wrapBody(invSubcategorySchema), InventoryV2Controller.saveSubcategory);
router.post('/v2/locations', ...requireInvOps, wrapBody(invLocationSchema), InventoryV2Controller.saveLocation);

router.get('/v2/assets', ...requireAnyPortal, InventoryV2Controller.listAssets);
router.post('/v2/assets', ...requireInvOps, wrapBody(invAssetSchema), InventoryV2Controller.saveAsset);
router.post('/v2/assets/assign', ...requireInvOps, wrapBody(assignAssetSchema), InventoryV2Controller.assignAsset);
router.post('/v2/assignments/:asgnId/return', ...requireInvOps, wrapBody(returnAssetSchema), InventoryV2Controller.returnAsset);
router.post('/v2/assets/transfer', ...requireInvOps, wrapBody(transferAssetSchema), InventoryV2Controller.transferAsset);

router.get('/v2/stock', ...requireInvOps, InventoryV2Controller.listStockItems);
router.post('/v2/stock', ...requireInvOps, wrapBody(stockItemSchema), InventoryV2Controller.createStockItem);
router.post('/v2/stock/movements', ...requireInvOps, wrapBody(stockMoveSchema), InventoryV2Controller.moveStock);

router.post('/v2/vendors', ...requireInvOps, wrapBody(invVendorSchema), InventoryV2Controller.saveVendor);
router.get('/v2/purchase-requests', ...requireInvOps, InventoryV2Controller.listPurchaseRequests);
router.post('/v2/purchase-requests', ...requireInvOps, wrapBody(purchaseRequestSchema), InventoryV2Controller.submitPurchaseRequest);
router.patch('/v2/purchase-requests/:reqId/decision', ...requireApprovers, wrapBody(purchaseDecisionSchema), InventoryV2Controller.decidePurchaseRequest);

router.get('/v2/purchase-orders', ...requireInvOps, InventoryV2Controller.listPurchaseOrders);
router.post('/v2/purchase-orders', ...requireInvOps, wrapBody(purchaseOrderSchema), InventoryV2Controller.createPurchaseOrder);
router.post('/v2/goods-receipts', ...requireInvOps, wrapBody(goodsReceiptSchema), InventoryV2Controller.recordGoodsReceipt);

router.get('/v2/invoices', ...requireFinance, InventoryV2Controller.listInvoices);
router.post('/v2/invoices', ...requireFinance, wrapBody(invInvoiceSchema), InventoryV2Controller.postInvoice);

router.get('/v2/operations', ...requireInvOps, InventoryV2Controller.listMaintenanceAndOps);
router.post('/v2/maintenance', ...requireInvOps, wrapBody(invMaintSchema), InventoryV2Controller.createMaintenance);
router.patch('/v2/maintenance/:id/status', ...requireInvOps, wrapBody(invMaintCompleteSchema), InventoryV2Controller.completeMaintenance);
router.post('/v2/damage-lost', ...requireInvOps, wrapBody(invDamageLostSchema), InventoryV2Controller.reportDamageOrLost);
router.post('/v2/disposals', ...requireInvOps, wrapBody(invDisposalSchema), InventoryV2Controller.requestDisposal);
router.patch('/v2/disposals/:id/decision', ...requireExecutive, wrapBody(invDisposalDecisionSchema), InventoryV2Controller.decideDisposal);

router.post('/v2/audits', ...requireInvOps, wrapBody(invAuditSchema), InventoryV2Controller.startAudit);
router.post('/v2/audits/:auditId/scan', ...requireInvOps, wrapBody(invAuditScanSchema), InventoryV2Controller.scanAuditItem);

router.put('/v2/settings', ...requireExecutive, wrapBody(invSettingsSchema), InventoryV2Controller.updateSettings);
router.get('/v2/activity-logs', ...requireExecutive, InventoryV2Controller.listActivityLogs);

export default router;
