import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { CommunicationV2Controller } from '../controllers/communication/communicationControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import {
  createGroupSchema,
  createThreadSchema,
  replyMessageSchema,
  threadStateSchema,
  circularSchema,
  circularReviewSchema,
  collegeAnnouncementSchema,
  emergencyNotificationSchema,
  complaintCreateV2Schema,
  complaintAssignSchema,
  complaintStatusSchema,
  complaintNoteSchema,
  feedbackCreateSchema,
  feedbackReviewSchema,
  appointmentCreateSchema,
  appointmentActionSchema,
  ptmCreateSchema,
  ptmRsvpSchema,
  ptmAttendanceSchema,
  ptmNoteSchema,
  emailTemplateSchema,
  sendTemplatedEmailSchema,
  commSettingsSchema,
} from '../validators/communication.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireAnyPortal = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.STUDENT, ROLES.PARENT, ROLES.ACCOUNTANT, ROLES.ADMIN_STAFF, ROLES.LIBRARIAN),
];
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireStaffOrExec = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.ADMIN_STAFF)];

// Metadata & Dashboard
router.get('/v2/reference-options', ...requireAnyPortal, CommunicationV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireAnyPortal, CommunicationV2Controller.getOverview);

// Internal Messaging & Groups
router.post('/v2/groups', ...requireStaffOrExec, wrapBody(createGroupSchema), CommunicationV2Controller.createGroup);
router.get('/v2/threads', ...requireAnyPortal, CommunicationV2Controller.listThreads);
router.post('/v2/threads', ...requireAnyPortal, enforceIdempotency(), wrapBody(createThreadSchema), CommunicationV2Controller.createThreadAndSend);
router.get('/v2/threads/:threadId', ...requireAnyPortal, CommunicationV2Controller.getThreadDetail);
router.post('/v2/threads/:threadId/reply', ...requireAnyPortal, enforceIdempotency(), wrapBody(replyMessageSchema), CommunicationV2Controller.replyToThread);
router.post('/v2/threads/:threadId/read', ...requireAnyPortal, CommunicationV2Controller.markThreadRead);
router.patch('/v2/threads/:threadId/state', ...requireAnyPortal, wrapBody(threadStateSchema), CommunicationV2Controller.updateThreadState);

// Official Circulars, Announcements, Notice Board & Emergency Broadcasts
router.get('/v2/circulars', ...requireAnyPortal, CommunicationV2Controller.listCirculars);
router.post('/v2/circulars', ...requireExecutive, wrapBody(circularSchema), CommunicationV2Controller.createCircular);
router.patch('/v2/circulars/:circularId', ...requireExecutive, CommunicationV2Controller.updateCircular);
router.post('/v2/circulars/:circularId/review', ...requireExecutive, wrapBody(circularReviewSchema), CommunicationV2Controller.reviewCircular);
router.post('/v2/circulars/:circularId/acknowledge', ...requireAnyPortal, CommunicationV2Controller.acknowledgeCircular);

router.get('/v2/announcements', ...requireAnyPortal, CommunicationV2Controller.listAnnouncements);
router.post('/v2/announcements', ...requireStaffOrExec, wrapBody(collegeAnnouncementSchema), CommunicationV2Controller.createAnnouncement);
router.patch('/v2/announcements/:announcementId', ...requireExecutive, CommunicationV2Controller.expireOrPinAnnouncement);

router.get('/v2/notice-board', ...requireAnyPortal, CommunicationV2Controller.getNoticeBoard);
router.post('/v2/notice-board/bookmark', ...requireAnyPortal, CommunicationV2Controller.toggleBookmark);

router.get('/v2/emergency', ...requireAnyPortal, CommunicationV2Controller.listEmergencyAlerts);
router.post('/v2/emergency', ...requireStaffOrExec, enforceIdempotency(), wrapBody(emergencyNotificationSchema), CommunicationV2Controller.issueEmergencyAlert);

// Complaints Management
router.get('/v2/complaints', ...requireAnyPortal, CommunicationV2Controller.listComplaints);
router.post('/v2/complaints', ...requireAnyPortal, wrapBody(complaintCreateV2Schema), CommunicationV2Controller.createComplaint);
router.get('/v2/complaints/:complaintId', ...requireAnyPortal, CommunicationV2Controller.getComplaintDetail);
router.post('/v2/complaints/:complaintId/assign', ...requireExecutive, wrapBody(complaintAssignSchema), CommunicationV2Controller.assignComplaint);
router.post('/v2/complaints/:complaintId/internal-notes', ...requireStaffOrExec, wrapBody(complaintNoteSchema), CommunicationV2Controller.addComplaintNote);
router.patch('/v2/complaints/:complaintId/status', ...requireStaffOrExec, wrapBody(complaintStatusSchema), CommunicationV2Controller.updateComplaintStatus);

// Suggestions & Feedback
router.get('/v2/feedback', ...requireAnyPortal, CommunicationV2Controller.listFeedback);
router.post('/v2/feedback', ...requireAnyPortal, wrapBody(feedbackCreateSchema), CommunicationV2Controller.submitFeedback);
router.patch('/v2/feedback/:feedbackId/review', ...requireExecutive, wrapBody(feedbackReviewSchema), CommunicationV2Controller.reviewFeedback);

// Appointments & Parent-Teacher Meetings
router.get('/v2/appointments', ...requireAnyPortal, CommunicationV2Controller.listAppointments);
router.post('/v2/appointments', ...requireAnyPortal, wrapBody(appointmentCreateSchema), CommunicationV2Controller.requestAppointment);
router.post('/v2/appointments/:appointmentId/action', ...requireAnyPortal, wrapBody(appointmentActionSchema), CommunicationV2Controller.actOnAppointment);

router.get('/v2/ptms', ...requireAnyPortal, CommunicationV2Controller.listPtms);
router.post('/v2/ptms', ...requireStaffOrExec, wrapBody(ptmCreateSchema), CommunicationV2Controller.createPtm);
router.post('/v2/ptms/:meetingId/rsvp', authenticateToken, authorizeRole(ROLES.PARENT), wrapBody(ptmRsvpSchema), CommunicationV2Controller.rsvpPtm);
router.post('/v2/ptms/:meetingId/attendance', ...requireStaffOrExec, wrapBody(ptmAttendanceSchema), CommunicationV2Controller.recordPtmAttendance);
router.get('/v2/ptms/:meetingId/notes', ...requireStaffOrExec, CommunicationV2Controller.listPtmNotes);
router.post('/v2/ptms/:meetingId/notes', ...requireStaffOrExec, wrapBody(ptmNoteSchema), CommunicationV2Controller.addPtmNote);

// Email Templates, Logs, Notifications, Reports, Settings & Audit
router.get('/v2/email-templates', ...requireExecutive, CommunicationV2Controller.listEmailTemplates);
router.put('/v2/email-templates/:templateId', ...requireExecutive, wrapBody(emailTemplateSchema), CommunicationV2Controller.updateEmailTemplate);
router.post('/v2/emails/send', ...requireExecutive, enforceIdempotency(), wrapBody(sendTemplatedEmailSchema), CommunicationV2Controller.sendTemplatedEmail);
router.get('/v2/emails/logs', ...requireExecutive, CommunicationV2Controller.listEmailLogs);
router.post('/v2/emails/:logId/retry', ...requireExecutive, CommunicationV2Controller.retryEmailLog);

router.get('/v2/notifications', ...requireAnyPortal, CommunicationV2Controller.listNotificationHistory);
router.post('/v2/notifications/:notificationId/read', ...requireAnyPortal, CommunicationV2Controller.markNotificationRead);

router.get('/v2/reports', ...requireExecutive, CommunicationV2Controller.getReports);
router.put('/v2/settings', ...requireChairman, wrapBody(commSettingsSchema), CommunicationV2Controller.updateSettings);
router.get('/v2/activity', ...requireExecutive, CommunicationV2Controller.listAuditLogs);

export default router;
