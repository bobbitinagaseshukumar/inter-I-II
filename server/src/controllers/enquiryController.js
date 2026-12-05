import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { EnquiryService } from '../services/enquiry.service.js';

export class EnquiryController {
  // === PUBLIC ENDPOINTS ===
  static getPublicFormsConfig = asyncHandler(async (req, res) => {
    const data = await EnquiryService.getPublicFormsConfig();
    res.setHeader('Cache-Control', 'public, max-age=20, stale-while-revalidate=60');
    return ApiResponse.success(res, data, 'Public enquiry forms config loaded');
  });

  static submitPublicEnquiry = asyncHandler(async (req, res) => {
    const data = await EnquiryService.submitPublicEnquiry(req.body || {}, {
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    res.setHeader('Cache-Control', 'no-store');
    return ApiResponse.created(res, data, 'Your enquiry has been received.');
  });

  // === ADMIN / STAFF ENDPOINTS ===
  static getOverview = asyncHandler(async (req, res) => {
    const data = await EnquiryService.getOverviewMetrics({
      dateFrom: req.query.dateFrom || null,
      dateTo: req.query.dateTo || null,
      category: req.query.category || null,
    });
    return ApiResponse.success(res, data, 'Enquiry overview metrics loaded');
  });

  static listEnquiries = asyncHandler(async (req, res) => {
    const data = await EnquiryService.listEnquiries({
      queue: req.query.queue || 'all',
      status: req.query.status || null,
      category: req.query.category || null,
      source: req.query.source || null,
      assignedTo: req.query.assignedTo || null,
      search: req.query.search || '',
      overdue: req.query.overdue || false,
      page: req.query.page || 1,
      limit: req.query.limit || 25,
    });
    return ApiResponse.success(res, data, 'Enquiries listed');
  });

  static getEnquiryDetail = asyncHandler(async (req, res) => {
    const data = await EnquiryService.getEnquiryDetail(req.params.id);
    return ApiResponse.success(res, data, 'Enquiry details loaded');
  });

  static listAssignableStaff = asyncHandler(async (req, res) => {
    const data = await EnquiryService.listAssignableStaff();
    return ApiResponse.success(res, data, 'Assignable staff loaded');
  });

  static assignEnquiry = asyncHandler(async (req, res) => {
    const data = await EnquiryService.assignEnquiry(req.params.id, req.body || {}, req.user);
    return ApiResponse.success(res, data, 'Enquiry assigned');
  });

  static bulkAssignEnquiries = asyncHandler(async (req, res) => {
    const data = await EnquiryService.bulkAssignEnquiries(req.body || {}, req.user);
    return ApiResponse.success(res, data, 'Bulk enquiry assignment complete');
  });

  static updateStatus = asyncHandler(async (req, res) => {
    const data = await EnquiryService.updateEnquiryStatus(req.params.id, req.body || {}, req.user);
    return ApiResponse.success(res, data, 'Enquiry status updated');
  });

  static reviewVisit = asyncHandler(async (req, res) => {
    const data = await EnquiryService.reviewCampusVisit(req.params.id, req.body || {}, req.user);
    return ApiResponse.success(res, data, 'Campus visit reviewed');
  });

  static addNote = asyncHandler(async (req, res) => {
    const data = await EnquiryService.addInternalNote(req.params.id, req.body || {}, req.user);
    return ApiResponse.created(res, data, 'Internal note saved');
  });

  static createFollowup = asyncHandler(async (req, res) => {
    const data = await EnquiryService.createFollowup(req.params.id, req.body || {}, req.user);
    return ApiResponse.created(res, data, 'Follow-up scheduled');
  });

  static completeFollowup = asyncHandler(async (req, res) => {
    const data = await EnquiryService.completeFollowup(req.params.followupId, req.body || {}, req.user);
    return ApiResponse.success(res, data, 'Follow-up completed');
  });

  static sendResponse = asyncHandler(async (req, res) => {
    const data = await EnquiryService.sendResponse(req.params.id, req.body || {}, req.user);
    return ApiResponse.created(res, data, 'Visitor email response processed');
  });

  static retryResponse = asyncHandler(async (req, res) => {
    const data = await EnquiryService.retryResponse(req.params.responseId, req.user);
    return ApiResponse.success(res, data, 'Email delivery retried');
  });

  static convertToAdmission = asyncHandler(async (req, res) => {
    const data = await EnquiryService.convertAdmissionEnquiryToApplication(req.params.id, req.user);
    return ApiResponse.created(res, data, 'Converted to draft admission application');
  });

  static downloadAttachment = asyncHandler(async (req, res) => {
    const { buffer, mimeType, filename } = await EnquiryService.downloadAttachment(req.params.attachmentId, req.user);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/"/g, '')}"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(buffer);
  });

  static getReports = asyncHandler(async (req, res) => {
    const data = await EnquiryService.getReports();
    return ApiResponse.success(res, data, 'Enquiry analytics reports loaded');
  });

  static exportCsv = asyncHandler(async (req, res) => {
    const csv = await EnquiryService.exportEnquiriesCsv(req.query || {});
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="website-enquiries-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(csv);
  });

  static listCategories = asyncHandler(async (req, res) => {
    const data = await EnquiryService.listCategories();
    return ApiResponse.success(res, data, 'Enquiry categories loaded');
  });

  static upsertCategory = asyncHandler(async (req, res) => {
    const data = await EnquiryService.upsertCategory(req.body || {});
    return ApiResponse.success(res, data, 'Enquiry category saved');
  });

  static deleteCategory = asyncHandler(async (req, res) => {
    const data = await EnquiryService.deleteCategory(req.params.id);
    return ApiResponse.success(res, data, 'Enquiry category deleted');
  });

  static listForms = asyncHandler(async (req, res) => {
    const data = await EnquiryService.listForms();
    return ApiResponse.success(res, data, 'Enquiry forms loaded');
  });

  static saveOrPublishForm = asyncHandler(async (req, res) => {
    const data = await EnquiryService.saveOrPublishForm(req.body || {}, req.user);
    return ApiResponse.success(res, data, req.body?.publish ? 'Form version published live' : 'Form schema saved');
  });

  static getSettings = asyncHandler(async (req, res) => {
    const data = await EnquiryService.getSettings();
    return ApiResponse.success(res, data, 'Enquiry settings loaded');
  });

  static updateSettings = asyncHandler(async (req, res) => {
    const data = await EnquiryService.updateSettings(req.body || {}, req.user);
    return ApiResponse.success(res, data, 'Enquiry settings updated');
  });

  static listTemplates = asyncHandler(async (req, res) => {
    const data = await EnquiryService.listTemplates();
    return ApiResponse.success(res, data, 'Email response templates loaded');
  });

  static upsertTemplate = asyncHandler(async (req, res) => {
    const data = await EnquiryService.upsertTemplate(req.body || {}, req.user);
    return ApiResponse.success(res, data, 'Email template saved');
  });

  static listActivityLogs = asyncHandler(async (req, res) => {
    const data = await EnquiryService.listActivityLogs(req.query.limit);
    return ApiResponse.success(res, data, 'Enquiry activity history loaded');
  });
}

export default EnquiryController;
