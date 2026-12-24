import { LibraryCatalogOpsService } from '../../services/library/libraryCatalogOps.service.js';
import { LibraryCirculationFinesService } from '../../services/library/libraryCirculationFines.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class LibraryV2Controller {
  static async getReferenceOptions(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.getReferenceOptions();
      return res.status(200).json(new ApiResponse(200, data, 'Library reference options fetched cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async getOverview(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.getDashboardOverview(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Library executive overview loaded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async getMyOverview(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.getMyLibraryOverview(req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Personal library overview fetched cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveCategory(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.saveCategory(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Library category saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async createAuthor(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.createAuthor(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Author saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async createPublisher(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.createPublisher(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Publisher saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listBooks(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.listBooks(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Library books catalog fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveBook(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.saveBook(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Library book catalog entry saved.'));
    } catch (err) {
      next(err);
    }
  }

  static async listCopies(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.listCopies(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Physical book copies fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async addCopy(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.addCopy(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Physical book copy registered cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateCopyStatus(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.updateCopyStatus(req.params.copyId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Physical copy updated cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listMemberships(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.listMemberships(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Library memberships fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async listEligibleUsers(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.listEligibleUsers();
      return res.status(200).json(new ApiResponse(200, data, 'Eligible institutional users fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async createOrSyncMembership(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.createOrSyncMembership(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Library membership provisioned cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateMembershipStatus(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.updateMembershipStatus(req.params.membershipId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Library membership updated cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async savePolicy(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.savePolicy(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Circulation policy saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listLoans(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.listLoans(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Library circulation loans fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async issueBook(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.issueBook(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Book issued cleanly with due-date tracking.'));
    } catch (err) {
      next(err);
    }
  }

  static async returnBook(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.returnBook(req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Book returned and inventory updated cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async renewBook(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.renewBook(req.body, req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Book loan renewed cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async runOverdueScan(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.runOverdueScan(req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Overdue scan & fine accruals completed cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listReservations(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.listReservations(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Reservations queue fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async createReservation(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.createReservation(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Book reservation queued cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async cancelReservation(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.cancelReservation(req.params.reservationId, req.user, req.body?.reason);
      return res.status(200).json(new ApiResponse(200, data, 'Reservation cancelled cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listIncidents(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.listIncidents();
      return res.status(200).json(new ApiResponse(200, data, 'Lost & damaged incidents fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async reportIncident(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.reportIncident(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Lost/damaged resource incident recorded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listFines(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.listFines(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Library fines ledger fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async recordFinePayment(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.recordFinePayment(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Library fine payment receipt recorded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async reconcileFine(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.reconcileFine(req.params.fineId, req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Library fine marked reconciled cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async requestFineWaiver(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.requestFineWaiver(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Fine waiver request submitted.'));
    } catch (err) {
      next(err);
    }
  }

  static async decideFineWaiver(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.decideFineWaiver(req.params.waiverId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Fine waiver decision recorded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listDigitalResources(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.listDigitalResources(req.query, req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Digital resources catalog fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveDigitalResource(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.saveDigitalResource(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Digital resource published cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async logDigitalAccess(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.logDigitalAccess(
        req.params.resourceId,
        req.body?.access_type || 'view',
        req.user,
        { ip: req.ip, userAgent: req.headers['user-agent'] }
      );
      return res.status(200).json(new ApiResponse(200, data, 'Digital access logged cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listVisits(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.listVisits(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Library reading room visits fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async checkInVisit(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.checkInVisit(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Checked in to library cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async checkOutVisit(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.checkOutVisit(req.params.visitId, req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Checked out of library cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async reserveSeat(req, res, next) {
    try {
      const data = await LibraryCirculationFinesService.reserveSeat(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Reading room seat reserved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listInventorySessions(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.listInventorySessions();
      return res.status(200).json(new ApiResponse(200, data, 'Inventory audit sessions fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async createInventorySession(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.createInventorySession(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Inventory audit session started cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async scanBarcodeInSession(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.scanBarcodeInSession(req.params.sessionId, req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Barcode audit scan recorded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async completeInventorySession(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.completeInventorySession(req.params.sessionId, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Inventory audit session completed cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.updateSettings(req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Library settings updated cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listActivityLogs(req, res, next) {
    try {
      const data = await LibraryCatalogOpsService.listActivityLogs();
      return res.status(200).json(new ApiResponse(200, data, 'Library audit history fetched.'));
    } catch (err) {
      next(err);
    }
  }
}
