import { Router } from 'express';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { EnquiryController } from '../controllers/enquiryController.js';

const router = Router();

const requireEnquiryStaff = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMISSION_STAFF, ROLES.ADMIN_STAFF, ROLES.DEPARTMENT_HEAD),
];

const requireChairmanOrPrincipal = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

const requireChairmanAuthority = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

// Overview, Reports, Staff List, Exports & Activity
router.get('/overview', ...requireEnquiryStaff, EnquiryController.getOverview);
router.get('/reports', ...requireEnquiryStaff, EnquiryController.getReports);
router.get('/export/csv', ...requireChairmanOrPrincipal, EnquiryController.exportCsv);
router.get('/staff', ...requireEnquiryStaff, EnquiryController.listAssignableStaff);
router.get('/activity', ...requireEnquiryStaff, EnquiryController.listActivityLogs);

// Categories, Dynamic Form Builder, Settings & Templates
router.get('/categories', ...requireEnquiryStaff, EnquiryController.listCategories);
router.post('/categories', ...requireChairmanAuthority, EnquiryController.upsertCategory);
router.delete('/categories/:id', ...requireChairmanAuthority, EnquiryController.deleteCategory);

router.get('/forms', ...requireEnquiryStaff, EnquiryController.listForms);
router.post('/forms', ...requireChairmanAuthority, EnquiryController.saveOrPublishForm);

router.get('/settings', ...requireEnquiryStaff, EnquiryController.getSettings);
router.patch('/settings', ...requireChairmanAuthority, EnquiryController.updateSettings);

router.get('/templates', ...requireEnquiryStaff, EnquiryController.listTemplates);
router.post('/templates', ...requireChairmanAuthority, EnquiryController.upsertTemplate);

// Secure Private Attachment Download & Bulk Assign
router.get('/attachments/:attachmentId/download', ...requireEnquiryStaff, EnquiryController.downloadAttachment);
router.post('/bulk-assign', ...requireChairmanOrPrincipal, EnquiryController.bulkAssignEnquiries);

// Follow-up & Response Retry
router.post('/followups/:followupId/complete', ...requireEnquiryStaff, EnquiryController.completeFollowup);
router.post('/responses/:responseId/retry', ...requireEnquiryStaff, EnquiryController.retryResponse);

// Enquiry Queue & Detail Operations
router.get('/', ...requireEnquiryStaff, EnquiryController.listEnquiries);
router.get('/:id', ...requireEnquiryStaff, EnquiryController.getEnquiryDetail);
router.post('/:id/assign', ...requireChairmanOrPrincipal, EnquiryController.assignEnquiry);
router.patch('/:id/status', ...requireEnquiryStaff, EnquiryController.updateStatus);
router.post('/:id/visit-review', ...requireEnquiryStaff, EnquiryController.reviewVisit);
router.post('/:id/notes', ...requireEnquiryStaff, EnquiryController.addNote);
router.post('/:id/followups', ...requireEnquiryStaff, EnquiryController.createFollowup);
router.post('/:id/respond', ...requireEnquiryStaff, EnquiryController.sendResponse);
router.post('/:id/convert-admission', ...requireChairmanOrPrincipal, EnquiryController.convertToAdmission);

export default router;
