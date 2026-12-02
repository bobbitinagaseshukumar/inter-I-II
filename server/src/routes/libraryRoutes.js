/**
 * College Library Management REST Routes
 * Combines legacy endpoints + strictly authenticated Library V2 Enterprise APIs
 */

import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { LibraryController } from '../controllers/libraryController.js';
import { LibraryV2Controller } from '../controllers/library/libraryControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  categorySchema,
  authorSchema,
  publisherSchema,
  bookSchema,
  copySchema,
  copyStatusUpdateSchema,
  membershipSchema,
  membershipStatusSchema,
  policySchema,
  issueBookSchema,
  returnBookSchema,
  renewBookSchema,
  reservationSchema,
  incidentSchema,
  finePaymentSchema,
  fineWaiverRequestSchema,
  fineWaiverDecisionSchema,
  digitalResourceSchema,
  visitCheckInSchema,
  seatReservationSchema,
  inventorySessionSchema,
  inventoryScanSchema,
  librarySettingsSchema,
} from '../validators/library.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireAnyPortal = [
  authenticateToken,
  authorizeRole(
    ROLES.CHAIRMAN,
    ROLES.SUPER_ADMIN,
    ROLES.PRINCIPAL,
    ROLES.LIBRARIAN,
    ROLES.ASSISTANT_LIBRARIAN,
    ROLES.FACULTY,
    ROLES.STUDENT,
    ROLES.PARENT,
    ROLES.ACCOUNTANT,
    ROLES.ADMIN_STAFF
  ),
];

const requireLibraryStaff = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.LIBRARIAN, ROLES.ASSISTANT_LIBRARIAN, ROLES.ADMIN_STAFF),
];

const requireSeniorLibraryOrExec = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.LIBRARIAN),
];

const requireFineCollectors = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.LIBRARIAN, ROLES.ASSISTANT_LIBRARIAN, ROLES.ACCOUNTANT),
];

const requireFineAccountantOrExec = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ACCOUNTANT),
];

const requireExecutive = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

// =========================================================================
// LIBRARY V2 ENTERPRISE AUTHENTICATED ROUTES (/api/v1/library/v2/*)
// =========================================================================
router.get('/v2/reference-options', ...requireAnyPortal, LibraryV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireLibraryStaff, LibraryV2Controller.getOverview);
router.get('/v2/my-overview', ...requireAnyPortal, LibraryV2Controller.getMyOverview);

// Catalog Taxonomies, Authors, Publishers, Books & Physical Copies
router.post('/v2/categories', ...requireSeniorLibraryOrExec, wrapBody(categorySchema), LibraryV2Controller.saveCategory);
router.post('/v2/authors', ...requireLibraryStaff, wrapBody(authorSchema), LibraryV2Controller.createAuthor);
router.post('/v2/publishers', ...requireLibraryStaff, wrapBody(publisherSchema), LibraryV2Controller.createPublisher);

router.get('/v2/books', ...requireAnyPortal, LibraryV2Controller.listBooks);
router.post('/v2/books', ...requireLibraryStaff, wrapBody(bookSchema), LibraryV2Controller.saveBook);

router.get('/v2/copies', ...requireLibraryStaff, LibraryV2Controller.listCopies);
router.post('/v2/copies', ...requireLibraryStaff, wrapBody(copySchema), LibraryV2Controller.addCopy);
router.patch('/v2/copies/:copyId', ...requireLibraryStaff, wrapBody(copyStatusUpdateSchema), LibraryV2Controller.updateCopyStatus);

// Memberships & Borrowing Policies
router.get('/v2/memberships', ...requireLibraryStaff, LibraryV2Controller.listMemberships);
router.get('/v2/eligible-users', ...requireLibraryStaff, LibraryV2Controller.listEligibleUsers);
router.post('/v2/memberships', ...requireLibraryStaff, wrapBody(membershipSchema), LibraryV2Controller.createOrSyncMembership);
router.patch('/v2/memberships/:membershipId', ...requireSeniorLibraryOrExec, wrapBody(membershipStatusSchema), LibraryV2Controller.updateMembershipStatus);
router.post('/v2/policies', ...requireSeniorLibraryOrExec, wrapBody(policySchema), LibraryV2Controller.savePolicy);

// Circulation: Issue, Return, Renew, Overdue Scan
router.get('/v2/loans', ...requireLibraryStaff, LibraryV2Controller.listLoans);
router.post('/v2/circulation/issue', ...requireLibraryStaff, wrapBody(issueBookSchema), LibraryV2Controller.issueBook);
router.post('/v2/circulation/return', ...requireLibraryStaff, wrapBody(returnBookSchema), LibraryV2Controller.returnBook);
router.post('/v2/circulation/renew', ...requireAnyPortal, wrapBody(renewBookSchema), LibraryV2Controller.renewBook);
router.post('/v2/circulation/overdue-scan', ...requireLibraryStaff, LibraryV2Controller.runOverdueScan);

// Reservations & Lost/Damaged Incidents
router.get('/v2/reservations', ...requireAnyPortal, LibraryV2Controller.listReservations);
router.post('/v2/reservations', ...requireAnyPortal, wrapBody(reservationSchema), LibraryV2Controller.createReservation);
router.post('/v2/reservations/:reservationId/cancel', ...requireAnyPortal, LibraryV2Controller.cancelReservation);

router.get('/v2/incidents', ...requireLibraryStaff, LibraryV2Controller.listIncidents);
router.post('/v2/incidents', ...requireLibraryStaff, wrapBody(incidentSchema), LibraryV2Controller.reportIncident);

// Fines, Payments, Accountant Reconciliation & Executive Waivers
router.get('/v2/fines', ...requireFineCollectors, LibraryV2Controller.listFines);
router.post('/v2/fines/payments', ...requireFineCollectors, wrapBody(finePaymentSchema), LibraryV2Controller.recordFinePayment);
router.post('/v2/fines/:fineId/reconcile', ...requireFineAccountantOrExec, LibraryV2Controller.reconcileFine);
router.post('/v2/fines/waivers', ...requireLibraryStaff, wrapBody(fineWaiverRequestSchema), LibraryV2Controller.requestFineWaiver);
router.patch('/v2/fines/waivers/:waiverId', ...requireSeniorLibraryOrExec, wrapBody(fineWaiverDecisionSchema), LibraryV2Controller.decideFineWaiver);

// Digital Library Resources & Isolated Reading Room Attendance
router.get('/v2/digital-resources', ...requireAnyPortal, LibraryV2Controller.listDigitalResources);
router.post('/v2/digital-resources', ...requireLibraryStaff, wrapBody(digitalResourceSchema), LibraryV2Controller.saveDigitalResource);
router.post('/v2/digital-resources/:resourceId/access', ...requireAnyPortal, LibraryV2Controller.logDigitalAccess);

router.get('/v2/visits', ...requireLibraryStaff, LibraryV2Controller.listVisits);
router.post('/v2/visits/check-in', ...requireAnyPortal, wrapBody(visitCheckInSchema), LibraryV2Controller.checkInVisit);
router.post('/v2/visits/:visitId/check-out', ...requireAnyPortal, LibraryV2Controller.checkOutVisit);
router.post('/v2/seats/reserve', ...requireAnyPortal, wrapBody(seatReservationSchema), LibraryV2Controller.reserveSeat);

// Stock Audits, Governance Settings & Audit Trail
router.get('/v2/inventory/sessions', ...requireLibraryStaff, LibraryV2Controller.listInventorySessions);
router.post('/v2/inventory/sessions', ...requireSeniorLibraryOrExec, wrapBody(inventorySessionSchema), LibraryV2Controller.createInventorySession);
router.post('/v2/inventory/sessions/:sessionId/scan', ...requireLibraryStaff, wrapBody(inventoryScanSchema), LibraryV2Controller.scanBarcodeInSession);
router.post('/v2/inventory/sessions/:sessionId/complete', ...requireSeniorLibraryOrExec, LibraryV2Controller.completeInventorySession);

router.put('/v2/settings', ...requireExecutive, wrapBody(librarySettingsSchema), LibraryV2Controller.updateSettings);
router.get('/v2/activity-logs', ...requireSeniorLibraryOrExec, LibraryV2Controller.listActivityLogs);

// =========================================================================
// LEGACY COMPATIBILITY ROUTES (Protected)
// =========================================================================
router.get('/dashboard', ...requireAnyPortal, LibraryController.getDashboard);
router.get('/locations', ...requireAnyPortal, LibraryController.getLibraries);
router.get('/locations/:id', ...requireAnyPortal, LibraryController.getLibraryById);
router.post('/locations', ...requireExecutive, LibraryController.createLibrary);
router.get('/categories', ...requireAnyPortal, LibraryController.getCategories);
router.post('/categories', ...requireSeniorLibraryOrExec, LibraryController.createCategory);
router.get('/authors', ...requireAnyPortal, LibraryController.getAuthors);
router.get('/publishers', ...requireAnyPortal, LibraryController.getPublishers);
router.get('/books', ...requireAnyPortal, LibraryController.getBooks);
router.post('/books', ...requireLibraryStaff, LibraryController.createBook);
router.get('/books/:id', ...requireAnyPortal, LibraryController.getBookById);
router.put('/books/:id', ...requireLibraryStaff, LibraryController.updateBook);
router.post('/books/:id/archive', ...requireSeniorLibraryOrExec, LibraryController.archiveBook);
router.get('/copies', ...requireLibraryStaff, LibraryController.getCopies);
router.post('/copies', ...requireLibraryStaff, LibraryController.addCopy);
router.get('/copies/barcode/:code', ...requireLibraryStaff, LibraryController.getCopyByBarcode);
router.get('/members', ...requireLibraryStaff, LibraryController.getMembers);
router.post('/members', ...requireLibraryStaff, LibraryController.createMembership);
router.get('/members/:id', ...requireLibraryStaff, LibraryController.getMemberById);
router.patch('/members/:id/status', ...requireSeniorLibraryOrExec, LibraryController.updateMembershipStatus);
router.get('/policies', ...requireAnyPortal, LibraryController.getPolicies);
router.post('/circulation/issue', ...requireLibraryStaff, LibraryController.issueBook);
router.post('/circulation/return', ...requireLibraryStaff, LibraryController.returnBook);
router.post('/circulation/renew', ...requireAnyPortal, LibraryController.renewBook);
router.get('/reservations', ...requireAnyPortal, LibraryController.getReservations);
router.post('/reservations', ...requireAnyPortal, LibraryController.createReservation);
router.post('/reservations/:id/cancel', ...requireAnyPortal, LibraryController.cancelReservation);
router.get('/fines', ...requireFineCollectors, LibraryController.getFines);
router.post('/fines/payments', ...requireFineCollectors, LibraryController.recordFinePayment);
router.post('/fines/waivers', ...requireLibraryStaff, LibraryController.requestFineWaiver);
router.patch('/fines/waivers/:id/decision', ...requireSeniorLibraryOrExec, LibraryController.decideFineWaiver);
router.get('/incidents', ...requireLibraryStaff, LibraryController.getIncidents);
router.post('/incidents', ...requireLibraryStaff, LibraryController.reportIncident);
router.get('/acquisitions', ...requireLibraryStaff, LibraryController.getAcquisitions);
router.post('/acquisitions', ...requireLibraryStaff, LibraryController.createAcquisitionRequest);
router.patch('/acquisitions/:id/review', ...requireSeniorLibraryOrExec, LibraryController.reviewAcquisition);
router.post('/acquisitions/:id/receive', ...requireLibraryStaff, LibraryController.receiveAcquisition);
router.get('/periodicals', ...requireAnyPortal, LibraryController.getPeriodicals);
router.post('/periodicals/:id/issues', ...requireLibraryStaff, LibraryController.recordPeriodicalIssue);
router.get('/digital-resources', ...requireAnyPortal, LibraryController.getDigitalResources);
router.post('/digital-resources/:id/access', ...requireAnyPortal, LibraryController.logDigitalAccess);
router.get('/inventory/sessions', ...requireLibraryStaff, LibraryController.getInventorySessions);
router.post('/inventory/sessions', ...requireSeniorLibraryOrExec, LibraryController.createInventorySession);
router.post('/inventory/sessions/:sessionId/scan', ...requireLibraryStaff, LibraryController.scanBarcodeInSession);
router.post('/inventory/sessions/:sessionId/complete', ...requireSeniorLibraryOrExec, LibraryController.completeInventorySession);
router.get('/student/overview', ...requireAnyPortal, LibraryController.getStudentOverview);
router.get('/faculty/overview', ...requireAnyPortal, LibraryController.getFacultyOverview);

export default router;
