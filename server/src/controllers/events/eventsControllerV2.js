import { EventsCoreService } from '../../services/events/eventsCore.service.js';
import { EventsOpsFinanceService } from '../../services/events/eventsOpsFinance.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'student',
});

export const EventsV2Controller = {
  async getReferenceOptions(req, res, next) {
    try { return ApiResponse.success(res, await EventsCoreService.getReferenceOptions(getActor(req)), 'Events metadata loaded'); }
    catch (err) { next(err); }
  },
  async getOverview(req, res, next) {
    try { return ApiResponse.success(res, await EventsCoreService.getOverviewDashboard(getActor(req)), 'Events overview loaded'); }
    catch (err) { next(err); }
  },
  async saveCategory(req, res, next) {
    try { return ApiResponse.created(res, await EventsCoreService.saveCategory(req.body, getActor(req)), 'Category saved'); }
    catch (err) { next(err); }
  },
  async createVenue(req, res, next) {
    try { return ApiResponse.created(res, await EventsCoreService.createVenue(req.body, getActor(req)), 'Venue created'); }
    catch (err) { next(err); }
  },
  async reserveVenue(req, res, next) {
    try { return ApiResponse.created(res, await EventsCoreService.reserveVenue(req.body, getActor(req)), 'Venue reserved'); }
    catch (err) { next(err); }
  },
  async listCalendar(req, res, next) {
    try { return ApiResponse.success(res, await EventsCoreService.listCalendar(getActor(req)), 'Calendar loaded'); }
    catch (err) { next(err); }
  },
  async listEvents(req, res, next) {
    try { return ApiResponse.success(res, await EventsCoreService.listEvents(req.query, getActor(req)), 'Events loaded'); }
    catch (err) { next(err); }
  },
  async createEvent(req, res, next) {
    try { return ApiResponse.created(res, await EventsCoreService.createEvent(req.body, getActor(req)), 'Event saved cleanly'); }
    catch (err) { next(err); }
  },
  async reviewEvent(req, res, next) {
    try { return ApiResponse.success(res, await EventsCoreService.reviewEvent(req.params.eventId, req.body, getActor(req)), 'Event workflow updated'); }
    catch (err) { next(err); }
  },
  async assignCoordinator(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.assignCoordinator(req.params.eventId, req.body, getActor(req)), 'Coordinator assigned'); }
    catch (err) { next(err); }
  },
  async listRegistrations(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listRegistrations({ eventId: req.query.eventId || null }, getActor(req)), 'Registrations loaded'); }
    catch (err) { next(err); }
  },
  async registerStudent(req, res, next) {
    try { return ApiResponse.created(res, await EventsCoreService.registerStudent(req.params.eventId, req.body, getActor(req)), 'Registered for event'); }
    catch (err) { next(err); }
  },
  async createTeam(req, res, next) {
    try { return ApiResponse.created(res, await EventsCoreService.createTeam(req.params.eventId, req.body, getActor(req)), 'Team created cleanly'); }
    catch (err) { next(err); }
  },
  async submitConsent(req, res, next) {
    try { return ApiResponse.success(res, await EventsCoreService.submitParentConsent(req.params.eventId, req.body, getActor(req)), 'Visit consent saved'); }
    catch (err) { next(err); }
  },
  async addSession(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.addSession(req.params.eventId, req.body, getActor(req)), 'Session added'); }
    catch (err) { next(err); }
  },
  async listTasks(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listTasks({ eventId: req.query.eventId || null }), 'Tasks loaded'); }
    catch (err) { next(err); }
  },
  async createTask(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.createTask(req.params.eventId, req.body, getActor(req)), 'Task created'); }
    catch (err) { next(err); }
  },
  async updateTaskStatus(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.updateTaskStatus(req.params.taskId, req.body), 'Task updated'); }
    catch (err) { next(err); }
  },
  async listTournaments(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listTournaments(), 'Tournaments loaded'); }
    catch (err) { next(err); }
  },
  async createTournament(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.createTournament(req.body, getActor(req)), 'Tournament created'); }
    catch (err) { next(err); }
  },
  async createMatch(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.createMatch(req.params.tournamentId, req.body, getActor(req)), 'Match scheduled'); }
    catch (err) { next(err); }
  },
  async recordMatchScore(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.recordMatchScore(req.params.matchId, req.body, getActor(req)), 'Match score saved cleanly'); }
    catch (err) { next(err); }
  },
  async listClubs(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listClubs(getActor(req)), 'Clubs loaded'); }
    catch (err) { next(err); }
  },
  async createClub(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.createClub(req.body, getActor(req)), 'Club created'); }
    catch (err) { next(err); }
  },
  async applyClub(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.applyClub(req.params.clubId, getActor(req)), 'Club application recorded'); }
    catch (err) { next(err); }
  },
  async reviewClubMembership(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.reviewClubMembership(req.params.membershipId, req.body.status, getActor(req)), 'Membership updated'); }
    catch (err) { next(err); }
  },
  async recordAttendance(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.recordAttendance(req.params.eventId, req.body, getActor(req)), 'Event attendance saved cleanly'); }
    catch (err) { next(err); }
  },
  async listResults(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listResults(req.query.eventId || null, getActor(req)), 'Event results loaded'); }
    catch (err) { next(err); }
  },
  async recordResult(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.recordResult(req.params.eventId, req.body, getActor(req)), 'Event result saved'); }
    catch (err) { next(err); }
  },
  async listCertificates(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listCertificates(getActor(req)), 'Certificates loaded'); }
    catch (err) { next(err); }
  },
  async issueCertificate(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.issueCertificate(req.params.eventId, req.body, getActor(req)), 'Certificate issued cleanly'); }
    catch (err) { next(err); }
  },
  async verifyCertificate(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.verifyCertificatePublic(req.params.code), 'Certificate verified'); }
    catch (err) { next(err); }
  },
  async listGallery(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listGallery(getActor(req)), 'Event gallery loaded'); }
    catch (err) { next(err); }
  },
  async uploadGalleryMedia(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.uploadGalleryMedia(req.params.eventId, req.body, getActor(req)), 'Media added'); }
    catch (err) { next(err); }
  },
  async listBudgets(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listBudgets(), 'Event budgets loaded'); }
    catch (err) { next(err); }
  },
  async createBudget(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.createBudgetProposal(req.body, getActor(req)), 'Budget proposal created'); }
    catch (err) { next(err); }
  },
  async actBudget(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.actOnBudget(req.params.proposalId, req.body, getActor(req)), 'Budget action executed'); }
    catch (err) { next(err); }
  },
  async listSponsorships(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listSponsorships(getActor(req)), 'Sponsorships loaded'); }
    catch (err) { next(err); }
  },
  async createSponsorship(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.createSponsorship(req.body, getActor(req)), 'Sponsorship recorded'); }
    catch (err) { next(err); }
  },
  async listFeedback(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listFeedback(req.query.eventId || null, getActor(req)), 'Event feedback loaded'); }
    catch (err) { next(err); }
  },
  async submitFeedback(req, res, next) {
    try { return ApiResponse.created(res, await EventsOpsFinanceService.submitFeedback(req.params.eventId, req.body, getActor(req)), 'Feedback saved'); }
    catch (err) { next(err); }
  },
  async getReports(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.generateReport(req.query.type), 'Event report loaded'); }
    catch (err) { next(err); }
  },
  async updateSettings(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.updateSettings(req.body, getActor(req)), 'Event settings saved'); }
    catch (err) { next(err); }
  },
  async listActivityLogs(req, res, next) {
    try { return ApiResponse.success(res, await EventsOpsFinanceService.listActivityLogs(), 'Activity log loaded'); }
    catch (err) { next(err); }
  },
};
