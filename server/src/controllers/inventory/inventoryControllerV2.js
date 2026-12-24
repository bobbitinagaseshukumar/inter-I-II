import { InventoryAssetsStockService } from '../../services/inventory/inventoryAssetsStock.service.js';
import { InventoryPurchaseOpsService } from '../../services/inventory/inventoryPurchaseOps.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class InventoryV2Controller {
  static async getReferenceOptions(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.getReferenceOptions();
      return res.status(200).json(new ApiResponse(200, data, 'Inventory metadata fetched cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async getOverview(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.getOverview(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Inventory executive overview loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveCategory(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.saveCategory(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Asset category saved.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveSubcategory(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.saveSubcategory(req.body);
      return res.status(201).json(new ApiResponse(201, data, 'Asset subcategory saved.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveLocation(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.saveLocation(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Location saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listAssets(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.listAssets(req.query, req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Asset register fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveAsset(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.saveAsset(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Asset registered with QR & barcode identifiers.'));
    } catch (err) {
      next(err);
    }
  }

  static async assignAsset(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.assignAsset(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Asset assigned cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async returnAsset(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.returnAsset(req.params.asgnId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Asset returned cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async transferAsset(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.transferAsset(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Asset transferred cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listStockItems(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.listStockItems();
      return res.status(200).json(new ApiResponse(200, data, 'Stock items fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async createStockItem(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.createStockItem(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Stock item added cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async moveStock(req, res, next) {
    try {
      const data = await InventoryAssetsStockService.moveStock(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Stock movement recorded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveVendor(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.saveVendor(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Vendor saved to canonical expense_vendors.'));
    } catch (err) {
      next(err);
    }
  }

  static async listPurchaseRequests(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.listPurchaseRequests();
      return res.status(200).json(new ApiResponse(200, data, 'Purchase requests fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async submitPurchaseRequest(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.submitPurchaseRequest(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Purchase request submitted.'));
    } catch (err) {
      next(err);
    }
  }

  static async decidePurchaseRequest(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.decidePurchaseRequest(req.params.reqId, req.body, req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Purchase approval status updated.'));
    } catch (err) {
      next(err);
    }
  }

  static async listPurchaseOrders(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.listPurchaseOrders();
      return res.status(200).json(new ApiResponse(200, data, 'Purchase orders fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async createPurchaseOrder(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.createPurchaseOrder(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Purchase order issued.'));
    } catch (err) {
      next(err);
    }
  }

  static async recordGoodsReceipt(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.recordGoodsReceipt(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Goods receipt posted & stock synced cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listInvoices(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.listInvoices();
      return res.status(200).json(new ApiResponse(200, data, 'Vendor invoices fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async postInvoice(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.postInvoice(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Vendor invoice linked to Expense Management cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listMaintenanceAndOps(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.listMaintenanceAndOps();
      return res.status(200).json(new ApiResponse(200, data, 'Asset maintenance, warranty & audit records loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async createMaintenance(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.createMaintenance(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Asset maintenance logged.'));
    } catch (err) {
      next(err);
    }
  }

  static async completeMaintenance(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.completeMaintenance(req.params.id, req.body);
      return res.status(200).json(new ApiResponse(200, data, 'Asset maintenance updated.'));
    } catch (err) {
      next(err);
    }
  }

  static async reportDamageOrLost(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.reportDamageOrLost(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Damage/lost report recorded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async requestDisposal(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.requestDisposal(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Disposal request submitted.'));
    } catch (err) {
      next(err);
    }
  }

  static async decideDisposal(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.decideDisposal(req.params.id, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Asset disposal status updated.'));
    } catch (err) {
      next(err);
    }
  }

  static async startAudit(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.startAudit(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Physical asset audit started.'));
    } catch (err) {
      next(err);
    }
  }

  static async scanAuditItem(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.scanAuditItem(req.params.auditId, req.body);
      return res.status(201).json(new ApiResponse(201, data, 'Audit scan recorded.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.updateSettings(req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Inventory settings saved.'));
    } catch (err) {
      next(err);
    }
  }

  static async listActivityLogs(req, res, next) {
    try {
      const data = await InventoryPurchaseOpsService.listActivityLogs();
      return res.status(200).json(new ApiResponse(200, data, 'Inventory audit logs fetched.'));
    } catch (err) {
      next(err);
    }
  }
}
