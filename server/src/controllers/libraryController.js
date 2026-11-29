/**
 * College Library Management Controller
 * Module 12: Catalogue, Physical Copies, Membership, Circulation, Fines,
 *            Acquisitions, Periodicals, Digital Resources, Audits & Self-Service
 */

import { LibraryService } from '../services/library.service.js';
import { ApiResponse } from '../utils/apiResponse.js';

export class LibraryController {
  // 1. Dashboard Metrics
  static async getDashboard(req, res, next) {
    try {
      const data = await LibraryService.getDashboardMetrics(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Library dashboard statistics fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // 2. Library Locations
  static async getLibraries(req, res, next) {
    try {
      const data = await LibraryService.getLibraries();
      return res.status(200).json(new ApiResponse(200, data, 'Library locations fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async getLibraryById(req, res, next) {
    try {
      const data = await LibraryService.getLibraryById(req.params.id);
      return res.status(200).json(new ApiResponse(200, data, 'Library location details fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async createLibrary(req, res, next) {
    try {
      const data = await LibraryService.createLibrary(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Library location configured successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // 3. Categories, Authors, Publishers
  static async getCategories(req, res, next) {
    try {
      const data = await LibraryService.getCategories();
      return res.status(200).json(new ApiResponse(200, data, 'Library categories fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async createCategory(req, res, next) {
    try {
      const data = await LibraryService.createCategory(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Category created successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async getAuthors(req, res, next) {
    try {
      const data = await LibraryService.getAuthors();
      return res.status(200).json(new ApiResponse(200, data, 'Authors fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async getPublishers(req, res, next) {
    try {
      const data = await LibraryService.getPublishers();
      return res.status(200).json(new ApiResponse(200, data, 'Publishers fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // 4. Book Catalogue (Titles)
  static async getBooks(req, res, next) {
    try {
      const data = await LibraryService.getBooks(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Book catalogue fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async getBookById(req, res, next) {
    try {
      const data = await LibraryService.getBookById(req.params.id);
      return res.status(200).json(new ApiResponse(200, data, 'Book details fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async createBook(req, res, next) {
    try {
      const data = await LibraryService.createBook(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Book added to catalogue successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateBook(req, res, next) {
    try {
      const data = await LibraryService.updateBook(req.params.id, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Book details updated successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async archiveBook(req, res, next) {
    try {
      const data = await LibraryService.archiveBook(req.params.id, req.body.reason, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Book archived successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // 5. Physical Copies
  static async getCopies(req, res, next) {
    try {
      const data = await LibraryService.getCopies(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Book copies inventory fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async getCopyByBarcode(req, res, next) {
    try {
      const data = await LibraryService.getCopyByBarcodeOrAccession(req.params.code);
      return res.status(200).json(new ApiResponse(200, data, 'Physical copy identified successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async addCopy(req, res, next) {
    try {
      const data = await LibraryService.addCopy(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Physical copy added to inventory.'));
    } catch (err) {
      next(err);
    }
  }

  // 6. Memberships
  static async getMembers(req, res, next) {
    try {
      const data = await LibraryService.getMembers(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Library members fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async getMemberById(req, res, next) {
    try {
      const data = await LibraryService.getMemberById(req.params.id);
      return res.status(200).json(new ApiResponse(200, data, 'Member profile and borrowing record fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async createMembership(req, res, next) {
    try {
      const data = await LibraryService.createMembership(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Library membership created successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateMembershipStatus(req, res, next) {
    try {
      const data = await LibraryService.updateMembershipStatus(req.params.id, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Membership status updated successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // 7. Circulation Policies
  static async getPolicies(req, res, next) {
    try {
      const data = await LibraryService.getCirculationPolicies();
      return res.status(200).json(new ApiResponse(200, data, 'Circulation borrowing policies fetched.'));
    } catch (err) {
      next(err);
    }
  }

  // 8. Circulation Operations (Issue, Return, Renewal)
  static async issueBook(req, res, next) {
    try {
      const data = await LibraryService.issueBook({
        ...req.body,
        issuedByUserId: req.user?.id,
      });
      return res.status(201).json(new ApiResponse(201, data, 'Book issued successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async returnBook(req, res, next) {
    try {
      const data = await LibraryService.returnBook({
        ...req.body,
        receivedByUserId: req.user?.id,
      });
      return res.status(200).json(new ApiResponse(200, data, 'Book return processed successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async renewBook(req, res, next) {
    try {
      const data = await LibraryService.renewBook({
        ...req.body,
        requestedByUserId: req.user?.id,
      });
      return res.status(200).json(new ApiResponse(200, data, 'Book loan renewed successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // 9. Reservations & Waitlist
  static async getReservations(req, res, next) {
    try {
      const data = await LibraryService.getReservations(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Reservations fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async createReservation(req, res, next) {
    try {
      const data = await LibraryService.createReservation({
        ...req.body,
        memberId: req.body.memberId || req.user?.roleId || req.user?.id,
      });
      return res.status(201).json(new ApiResponse(201, data, 'Book reserved successfully. You have been placed in the queue.'));
    } catch (err) {
      next(err);
    }
  }

  static async cancelReservation(req, res, next) {
    try {
      const data = await LibraryService.cancelReservation(req.params.id, req.body.reason);
      return res.status(200).json(new ApiResponse(200, data, 'Reservation cancelled successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // 10. Fines & Payments
  static async getFines(req, res, next) {
    try {
      const data = await LibraryService.getFines(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Library fines fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async recordFinePayment(req, res, next) {
    try {
      const data = await LibraryService.recordFinePayment({
        ...req.body,
        collectedByUserId: req.user?.id,
      });
      return res.status(200).json(new ApiResponse(200, data, 'Fine payment recorded and receipt generated.'));
    } catch (err) {
      next(err);
    }
  }

  static async requestFineWaiver(req, res, next) {
    try {
      const data = await LibraryService.requestFineWaiver({
        ...req.body,
        requestedByUserId: req.user?.id,
      });
      return res.status(201).json(new ApiResponse(201, data, 'Fine waiver request submitted for review.'));
    } catch (err) {
      next(err);
    }
  }

  static async decideFineWaiver(req, res, next) {
    try {
      const data = await LibraryService.decideFineWaiver({
        requestId: req.params.id,
        ...req.body,
        reviewedByUserId: req.user?.id,
      });
      return res.status(200).json(new ApiResponse(200, data, `Fine waiver ${req.body.decision} successfully.`));
    } catch (err) {
      next(err);
    }
  }

  // 11. Incidents
  static async getIncidents(req, res, next) {
    try {
      const data = await LibraryService.getIncidents();
      return res.status(200).json(new ApiResponse(200, data, 'Resource incident reports fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async reportIncident(req, res, next) {
    try {
      const data = await LibraryService.reportIncident(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Resource incident reported and investigated.'));
    } catch (err) {
      next(err);
    }
  }

  // 12. Acquisitions & Purchase
  static async getAcquisitions(req, res, next) {
    try {
      const data = await LibraryService.getAcquisitionRequests(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Acquisition requests fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async createAcquisitionRequest(req, res, next) {
    try {
      const data = await LibraryService.createAcquisitionRequest(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Acquisition purchase request submitted successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async reviewAcquisition(req, res, next) {
    try {
      const data = await LibraryService.reviewAcquisitionRequest(req.params.id, req.body);
      return res.status(200).json(new ApiResponse(200, data, `Acquisition request ${req.body.decision} successfully.`));
    } catch (err) {
      next(err);
    }
  }

  static async receiveAcquisition(req, res, next) {
    try {
      const data = await LibraryService.receiveAcquisitionAndGenerateAccessions(req.params.id, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Acquisition received and accession numbers generated.'));
    } catch (err) {
      next(err);
    }
  }

  // 13. Periodicals & Journals
  static async getPeriodicals(req, res, next) {
    try {
      const data = await LibraryService.getPeriodicals();
      return res.status(200).json(new ApiResponse(200, data, 'Periodicals & journals fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async recordPeriodicalIssue(req, res, next) {
    try {
      const data = await LibraryService.recordPeriodicalIssue(req.params.id, req.body);
      return res.status(201).json(new ApiResponse(201, data, 'Periodical issue logged successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // 14. Digital Resources & E-Library
  static async getDigitalResources(req, res, next) {
    try {
      const data = await LibraryService.getDigitalResources(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Digital library resources fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async logDigitalAccess(req, res, next) {
    try {
      const data = await LibraryService.logResourceAccess(req.params.id, req.user?.id, req.body.accessType);
      return res.status(200).json(new ApiResponse(200, data, 'Resource access recorded.'));
    } catch (err) {
      next(err);
    }
  }

  // 15. Inventory Stock Audits
  static async getInventorySessions(req, res, next) {
    try {
      const data = await LibraryService.getInventorySessions();
      return res.status(200).json(new ApiResponse(200, data, 'Inventory audit sessions fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async createInventorySession(req, res, next) {
    try {
      const data = await LibraryService.createInventorySession(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Inventory audit session initialized.'));
    } catch (err) {
      next(err);
    }
  }

  static async scanBarcodeInSession(req, res, next) {
    try {
      const data = await LibraryService.scanBarcodeInSession(req.params.sessionId, req.body.barcode, req.body.scannedLocation);
      return res.status(200).json(new ApiResponse(200, data, 'Barcode scanned and verified.'));
    } catch (err) {
      next(err);
    }
  }

  static async completeInventorySession(req, res, next) {
    try {
      const data = await LibraryService.completeInventorySession(req.params.sessionId);
      return res.status(200).json(new ApiResponse(200, data, 'Inventory audit session finalized and discrepancies calculated.'));
    } catch (err) {
      next(err);
    }
  }

  // 16. Student & Faculty Self-Service Portals
  static async getStudentOverview(req, res, next) {
    try {
      const data = await LibraryService.getStudentLibraryOverview(req.user?.id || 'usr-stu-001');
      return res.status(200).json(new ApiResponse(200, data, 'Student library overview fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async getFacultyOverview(req, res, next) {
    try {
      const data = await LibraryService.getFacultyLibraryOverview(req.user?.id || 'usr-fac-001');
      return res.status(200).json(new ApiResponse(200, data, 'Faculty library overview fetched.'));
    } catch (err) {
      next(err);
    }
  }
}

export default LibraryController;
