import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { EventsV2Controller } from '../controllers/events/eventsControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  eventCategorySchema,
  eventSchema,
  eventReviewSchema,
  coordinatorAssignSchema,
  venueSchema,
  venueBookingSchema,
  sessionSchema,
  taskSchema,
  taskStatusSchema,
  registerEventSchema,
  teamCreateSchema,
  consentSchema,
  tournamentSchema,
  matchSchema,
  matchScoreSchema,
  clubSchema,
  clubReviewSchema,
  eventAttendanceSchema,
  eventResultSchema,
  certificateIssueSchema,
  galleryMediaSchema,
  budgetProposalSchema,
  budgetActionSchema,
  sponsorshipSchema,
  eventFeedbackSchema,
  eventSettingsSchema,
} from '../validators/events.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireAnyPortal = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.STUDENT, ROLES.PARENT, ROLES.ACCOUNTANT, ROLES.ADMIN_STAFF, ROLES.LIBRARIAN),
];
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireStaffOrExec = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.ADMIN_STAFF)];
const requireFinanceAccess = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ACCOUNTANT, ROLES.FACULTY)];

// Public Certificate Verification
router.get('/v2/certificates/verify/:code', EventsV2Controller.verifyCertificate);

// Metadata & Dashboard
router.get('/v2/reference-options', ...requireAnyPortal, EventsV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireAnyPortal, EventsV2Controller.getOverview);
router.get('/v2/calendar', ...requireAnyPortal, EventsV2Controller.listCalendar);

// Categories & Venues
router.post('/v2/categories', ...requireExecutive, wrapBody(eventCategorySchema), EventsV2Controller.saveCategory);
router.post('/v2/venues', ...requireExecutive, wrapBody(venueSchema), EventsV2Controller.createVenue);
router.post('/v2/venue-bookings', ...requireStaffOrExec, wrapBody(venueBookingSchema), EventsV2Controller.reserveVenue);

// Events CRUD, Approval, Sessions, Coordinators, Tasks
router.get('/v2/events', ...requireAnyPortal, EventsV2Controller.listEvents);
router.post('/v2/events', ...requireStaffOrExec, wrapBody(eventSchema), EventsV2Controller.createEvent);
router.post('/v2/events/:eventId/review', ...requireStaffOrExec, wrapBody(eventReviewSchema), EventsV2Controller.reviewEvent);
router.post('/v2/events/:eventId/coordinators', ...requireExecutive, wrapBody(coordinatorAssignSchema), EventsV2Controller.assignCoordinator);
router.post('/v2/events/:eventId/sessions', ...requireStaffOrExec, wrapBody(sessionSchema), EventsV2Controller.addSession);
router.get('/v2/tasks', ...requireStaffOrExec, EventsV2Controller.listTasks);
router.post('/v2/events/:eventId/tasks', ...requireStaffOrExec, wrapBody(taskSchema), EventsV2Controller.createTask);
router.patch('/v2/tasks/:taskId/status', ...requireStaffOrExec, wrapBody(taskStatusSchema), EventsV2Controller.updateTaskStatus);

// Registrations, Teams & Parent Educational Visit Consent
router.get('/v2/registrations', ...requireAnyPortal, EventsV2Controller.listRegistrations);
router.post('/v2/events/:eventId/register', authenticateToken, authorizeRole(ROLES.STUDENT), wrapBody(registerEventSchema), EventsV2Controller.registerStudent);
router.post('/v2/events/:eventId/teams', authenticateToken, authorizeRole(ROLES.STUDENT), wrapBody(teamCreateSchema), EventsV2Controller.createTeam);
router.post('/v2/events/:eventId/consent', authenticateToken, authorizeRole(ROLES.PARENT), wrapBody(consentSchema), EventsV2Controller.submitConsent);

// Sports Tournaments & Clubs
router.get('/v2/tournaments', ...requireAnyPortal, EventsV2Controller.listTournaments);
router.post('/v2/tournaments', ...requireStaffOrExec, wrapBody(tournamentSchema), EventsV2Controller.createTournament);
router.post('/v2/tournaments/:tournamentId/matches', ...requireStaffOrExec, wrapBody(matchSchema), EventsV2Controller.createMatch);
router.post('/v2/matches/:matchId/score', ...requireStaffOrExec, wrapBody(matchScoreSchema), EventsV2Controller.recordMatchScore);

router.get('/v2/clubs', ...requireAnyPortal, EventsV2Controller.listClubs);
router.post('/v2/clubs', ...requireStaffOrExec, wrapBody(clubSchema), EventsV2Controller.createClub);
router.post('/v2/clubs/:clubId/apply', authenticateToken, authorizeRole(ROLES.STUDENT), EventsV2Controller.applyClub);
router.patch('/v2/club-memberships/:membershipId', ...requireStaffOrExec, wrapBody(clubReviewSchema), EventsV2Controller.reviewClubMembership);

// Event Attendance, Results, Certificates & Gallery
router.post('/v2/events/:eventId/attendance', ...requireStaffOrExec, wrapBody(eventAttendanceSchema), EventsV2Controller.recordAttendance);
router.get('/v2/results', ...requireAnyPortal, EventsV2Controller.listResults);
router.post('/v2/events/:eventId/results', ...requireStaffOrExec, wrapBody(eventResultSchema), EventsV2Controller.recordResult);
router.get('/v2/certificates', ...requireAnyPortal, EventsV2Controller.listCertificates);
router.post('/v2/events/:eventId/certificates', ...requireStaffOrExec, wrapBody(certificateIssueSchema), EventsV2Controller.issueCertificate);
router.get('/v2/gallery', ...requireAnyPortal, EventsV2Controller.listGallery);
router.post('/v2/events/:eventId/gallery', ...requireStaffOrExec, wrapBody(galleryMediaSchema), EventsV2Controller.uploadGalleryMedia);

// Budget/Expenses (Expense Management Integration), Sponsorships, Feedback, Reports & Governance
router.get('/v2/budgets', ...requireFinanceAccess, EventsV2Controller.listBudgets);
router.post('/v2/budgets', ...requireStaffOrExec, wrapBody(budgetProposalSchema), EventsV2Controller.createBudget);
router.post('/v2/budgets/:proposalId/action', ...requireExecutive, wrapBody(budgetActionSchema), EventsV2Controller.actBudget);

router.get('/v2/sponsorships', ...requireFinanceAccess, EventsV2Controller.listSponsorships);
router.post('/v2/sponsorships', ...requireExecutive, wrapBody(sponsorshipSchema), EventsV2Controller.createSponsorship);

router.get('/v2/feedback', ...requireAnyPortal, EventsV2Controller.listFeedback);
router.post('/v2/events/:eventId/feedback', authenticateToken, authorizeRole(ROLES.STUDENT, ROLES.FACULTY, ROLES.PARENT), wrapBody(eventFeedbackSchema), EventsV2Controller.submitFeedback);

router.get('/v2/reports', ...requireExecutive, EventsV2Controller.getReports);
router.put('/v2/settings', ...requireChairman, wrapBody(eventSettingsSchema), EventsV2Controller.updateSettings);
router.get('/v2/activity', ...requireExecutive, EventsV2Controller.listActivityLogs);

export default router;
