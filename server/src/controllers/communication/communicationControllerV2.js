import { CommunicationMessagingService } from '../../services/communication/communicationMessaging.service.js';
import { CommunicationGovernanceService } from '../../services/communication/communicationGovernance.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'student',
});

export const CommunicationV2Controller = {
  async getReferenceOptions(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationMessagingService.getReferenceOptions(getActor(req)), 'Communication metadata loaded'); }
    catch (err) { next(err); }
  },

  async getOverview(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationMessagingService.getOverviewDashboard(getActor(req)), 'Communication dashboard loaded'); }
    catch (err) { next(err); }
  },

  async createGroup(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationMessagingService.createGroup(req.body, getActor(req)), 'Communication group created'); }
    catch (err) { next(err); }
  },

  async listThreads(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationMessagingService.listThreads(req.query, getActor(req)), 'Threads retrieved'); }
    catch (err) { next(err); }
  },

  async createThreadAndSend(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationMessagingService.createThreadAndSend(req.body, getActor(req)), 'Message sent'); }
    catch (err) { next(err); }
  },

  async getThreadDetail(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationMessagingService.getThreadDetail(req.params.threadId, req.query, getActor(req)), 'Thread messages loaded'); }
    catch (err) { next(err); }
  },

  async replyToThread(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationMessagingService.replyToThread(req.params.threadId, req.body, getActor(req)), 'Reply sent'); }
    catch (err) { next(err); }
  },

  async markThreadRead(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationMessagingService.markThreadRead(req.params.threadId, getActor(req)), 'Thread marked read'); }
    catch (err) { next(err); }
  },

  async updateThreadState(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationMessagingService.updateThreadState(req.params.threadId, req.body, getActor(req)), 'Thread state updated'); }
    catch (err) { next(err); }
  },

  // Circulars
  async listCirculars(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listCirculars(req.query, getActor(req)), 'Circulars loaded'); }
    catch (err) { next(err); }
  },

  async createCircular(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationGovernanceService.createCircular(req.body, getActor(req)), 'Circular saved'); }
    catch (err) { next(err); }
  },

  async updateCircular(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.updateCircular(req.params.circularId, req.body, getActor(req)), 'Circular updated with version snapshot'); }
    catch (err) { next(err); }
  },

  async reviewCircular(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.reviewCircular(req.params.circularId, req.body, getActor(req)), 'Circular workflow updated'); }
    catch (err) { next(err); }
  },

  async acknowledgeCircular(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.acknowledgeCircular(req.params.circularId, getActor(req)), 'Circular acknowledged'); }
    catch (err) { next(err); }
  },

  // Announcements, Notice Board & Emergency Alerts
  async listAnnouncements(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listAnnouncements({ scope: req.query.scope || null, includeExpired: req.query.includeExpired === 'true' }, getActor(req)), 'Announcements loaded'); }
    catch (err) { next(err); }
  },

  async createAnnouncement(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationGovernanceService.createAnnouncement(req.body, getActor(req)), 'Announcement saved'); }
    catch (err) { next(err); }
  },

  async expireOrPinAnnouncement(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.expireOrPinAnnouncement(req.params.announcementId, req.body, getActor(req)), 'Announcement updated'); }
    catch (err) { next(err); }
  },

  async getNoticeBoard(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.getNoticeBoard(req.query, getActor(req)), 'Notice board loaded'); }
    catch (err) { next(err); }
  },

  async toggleBookmark(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.toggleBookmark(req.body, getActor(req)), 'Bookmark toggled'); }
    catch (err) { next(err); }
  },

  async listEmergencyAlerts(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listEmergencyAlerts(), 'Emergency notifications loaded'); }
    catch (err) { next(err); }
  },

  async issueEmergencyAlert(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationGovernanceService.issueEmergencyAlert(req.body, getActor(req)), 'Emergency broadcast issued'); }
    catch (err) { next(err); }
  },

  // Complaints
  async listComplaints(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listComplaints({ status: req.query.status || null, category: req.query.category || null, onlyMine: req.query.onlyMine === 'true' }, getActor(req)), 'Complaints loaded'); }
    catch (err) { next(err); }
  },

  async createComplaint(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationGovernanceService.createComplaint(req.body, getActor(req)), 'Complaint registered cleanly'); }
    catch (err) { next(err); }
  },

  async getComplaintDetail(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.getComplaintDetail(req.params.complaintId, getActor(req)), 'Complaint details loaded'); }
    catch (err) { next(err); }
  },

  async assignComplaint(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.assignComplaint(req.params.complaintId, req.body, getActor(req)), 'Complaint assigned cleanly'); }
    catch (err) { next(err); }
  },

  async addComplaintNote(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationGovernanceService.addComplaintInternalNote(req.params.complaintId, req.body, getActor(req)), 'Internal note recorded'); }
    catch (err) { next(err); }
  },

  async updateComplaintStatus(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.updateComplaintStatus(req.params.complaintId, req.body, getActor(req)), 'Complaint status updated'); }
    catch (err) { next(err); }
  },

  // Feedback
  async listFeedback(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listFeedback(getActor(req)), 'Feedback entries loaded'); }
    catch (err) { next(err); }
  },

  async submitFeedback(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationGovernanceService.submitFeedback(req.body, getActor(req)), 'Feedback submitted cleanly'); }
    catch (err) { next(err); }
  },

  async reviewFeedback(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.reviewFeedback(req.params.feedbackId, req.body, getActor(req)), 'Feedback review recorded'); }
    catch (err) { next(err); }
  },

  // Appointments & PTMs
  async listAppointments(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listAppointments(getActor(req)), 'Appointments loaded'); }
    catch (err) { next(err); }
  },

  async requestAppointment(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationGovernanceService.requestAppointment(req.body, getActor(req)), 'Appointment requested cleanly'); }
    catch (err) { next(err); }
  },

  async actOnAppointment(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.actOnAppointment(req.params.appointmentId, req.body, getActor(req)), 'Appointment updated'); }
    catch (err) { next(err); }
  },

  async listPtms(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listPtms(getActor(req)), 'Parent-Teacher Meetings loaded'); }
    catch (err) { next(err); }
  },

  async createPtm(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationGovernanceService.createPtm(req.body, getActor(req)), 'Parent-Teacher Meeting scheduled cleanly'); }
    catch (err) { next(err); }
  },

  async rsvpPtm(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.rsvpPtm(req.params.meetingId, req.body, getActor(req)), 'RSVP updated'); }
    catch (err) { next(err); }
  },

  async recordPtmAttendance(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.recordPtmAttendance(req.params.meetingId, req.body, getActor(req)), 'Meeting attendance recorded'); }
    catch (err) { next(err); }
  },

  async addPtmNote(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationGovernanceService.addPtmNote(req.params.meetingId, req.body, getActor(req)), 'Meeting note recorded'); }
    catch (err) { next(err); }
  },

  async listPtmNotes(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listPtmNotes(req.params.meetingId, getActor(req)), 'Meeting notes loaded'); }
    catch (err) { next(err); }
  },

  // Email Templates, Logs, Notifications, Reports, Settings & Audit
  async listEmailTemplates(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listEmailTemplates(), 'Email templates loaded'); }
    catch (err) { next(err); }
  },

  async updateEmailTemplate(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.updateEmailTemplate(req.params.templateId, req.body, getActor(req)), 'Email template updated'); }
    catch (err) { next(err); }
  },

  async sendTemplatedEmail(req, res, next) {
    try { return ApiResponse.created(res, await CommunicationGovernanceService.sendTemplatedEmail(req.body, getActor(req)), 'Email dispatch logged'); }
    catch (err) { next(err); }
  },

  async retryEmailLog(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.retryEmailLog(req.params.logId, getActor(req)), 'Email retry executed'); }
    catch (err) { next(err); }
  },

  async listEmailLogs(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listEmailLogs(getActor(req)), 'Email delivery logs loaded'); }
    catch (err) { next(err); }
  },

  async listNotificationHistory(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listNotificationHistory({ channel: req.query.channel || null, unreadOnly: req.query.unreadOnly === 'true' }, getActor(req)), 'Notification history loaded'); }
    catch (err) { next(err); }
  },

  async markNotificationRead(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.markNotificationRead(req.params.notificationId, getActor(req)), 'Notification marked read'); }
    catch (err) { next(err); }
  },

  async getReports(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.generateReport(req.query.type), 'Communication analytics loaded'); }
    catch (err) { next(err); }
  },

  async updateSettings(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.updateSettings(req.body, getActor(req)), 'Communication settings saved'); }
    catch (err) { next(err); }
  },

  async listAuditLogs(req, res, next) {
    try { return ApiResponse.success(res, await CommunicationGovernanceService.listAuditLogs(), 'Communication audit logs loaded'); }
    catch (err) { next(err); }
  },
};
