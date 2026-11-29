/**
 * College Library Management REST Routes
 * Module 12: Catalogue, Copies, Membership, Circulation, Fines,
 *            Acquisitions, Periodicals, Digital Resources & Audits
 */

import { Router } from 'express';
import { LibraryController } from '../controllers/libraryController.js';

const router = Router();

// 1. Dashboard Statistics
router.get('/dashboard', LibraryController.getDashboard);

// 2. Library Locations / Branches
router.get('/locations', LibraryController.getLibraries);
router.get('/locations/:id', LibraryController.getLibraryById);
router.post('/locations', LibraryController.createLibrary);

// 3. Categories, Authors & Publishers
router.get('/categories', LibraryController.getCategories);
router.post('/categories', LibraryController.createCategory);
router.get('/authors', LibraryController.getAuthors);
router.get('/publishers', LibraryController.getPublishers);

// 4. Book Catalogue (Master Titles)
router.get('/books', LibraryController.getBooks);
router.post('/books', LibraryController.createBook);
router.get('/books/:id', LibraryController.getBookById);
router.put('/books/:id', LibraryController.updateBook);
router.post('/books/:id/archive', LibraryController.archiveBook);

// 5. Physical Copies & Barcode Identification
router.get('/copies', LibraryController.getCopies);
router.post('/copies', LibraryController.addCopy);
router.get('/copies/barcode/:code', LibraryController.getCopyByBarcode);

// 6. Library Memberships
router.get('/members', LibraryController.getMembers);
router.post('/members', LibraryController.createMembership);
router.get('/members/:id', LibraryController.getMemberById);
router.patch('/members/:id/status', LibraryController.updateMembershipStatus);

// 7. Circulation Policies
router.get('/policies', LibraryController.getPolicies);

// 8. Circulation Operations (Issue, Return, Renewal)
router.post('/circulation/issue', LibraryController.issueBook);
router.post('/circulation/return', LibraryController.returnBook);
router.post('/circulation/renew', LibraryController.renewBook);

// 9. Reservations & Waitlist
router.get('/reservations', LibraryController.getReservations);
router.post('/reservations', LibraryController.createReservation);
router.post('/reservations/:id/cancel', LibraryController.cancelReservation);

// 10. Overdue & Fine Management
router.get('/fines', LibraryController.getFines);
router.post('/fines/payments', LibraryController.recordFinePayment);
router.post('/fines/waivers', LibraryController.requestFineWaiver);
router.patch('/fines/waivers/:id/decision', LibraryController.decideFineWaiver);

// 11. Resource Incidents (Lost, Damaged, Missing)
router.get('/incidents', LibraryController.getIncidents);
router.post('/incidents', LibraryController.reportIncident);

// 12. Acquisitions & Purchase Requests
router.get('/acquisitions', LibraryController.getAcquisitions);
router.post('/acquisitions', LibraryController.createAcquisitionRequest);
router.patch('/acquisitions/:id/review', LibraryController.reviewAcquisition);
router.post('/acquisitions/:id/receive', LibraryController.receiveAcquisition);

// 13. Periodicals, Journals & Magazines
router.get('/periodicals', LibraryController.getPeriodicals);
router.post('/periodicals/:id/issues', LibraryController.recordPeriodicalIssue);

// 14. Digital Library & E-Resources
router.get('/digital-resources', LibraryController.getDigitalResources);
router.post('/digital-resources/:id/access', LibraryController.logDigitalAccess);

// 15. Inventory Verification & Stock Audits
router.get('/inventory/sessions', LibraryController.getInventorySessions);
router.post('/inventory/sessions', LibraryController.createInventorySession);
router.post('/inventory/sessions/:sessionId/scan', LibraryController.scanBarcodeInSession);
router.post('/inventory/sessions/:sessionId/complete', LibraryController.completeInventorySession);

// 16. Student & Faculty Self-Service Views
router.get('/student/overview', LibraryController.getStudentOverview);
router.get('/faculty/overview', LibraryController.getFacultyOverview);

export default router;
