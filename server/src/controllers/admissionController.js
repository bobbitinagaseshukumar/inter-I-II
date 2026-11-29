/**
 * College Online Admission & Enrollment Controller
 * Module 06: REST API Handlers
 */

import { AdmissionService } from '../services/admission.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const admissionController = {
  // 1. Campaigns
  getCampaigns: asyncHandler(async (req, res) => {
    const campaigns = await AdmissionService.getAdmissionCampaigns(req.query);
    return ApiResponse.success(res, campaigns, 'Admission campaigns retrieved successfully');
  }),

  getCampaignById: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const campaign = await AdmissionService.getAdmissionCampaignById(id);
    return ApiResponse.success(res, campaign, 'Admission campaign details retrieved');
  }),

  createCampaign: asyncHandler(async (req, res) => {
    const userId = req.user?.userId || 'admin-001';
    const campaign = await AdmissionService.createAdmissionCampaign(req.body, userId);
    return ApiResponse.created(res, campaign, 'Admission campaign created successfully');
  }),

  publishCampaign: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user?.userId || 'admin-001';
    const campaign = await AdmissionService.publishAdmissionCampaign(id, userId);
    return ApiResponse.success(res, campaign, 'Admission campaign published to public website');
  }),

  // 2. Applications
  createDraft: asyncHandler(async (req, res) => {
    const userId = req.user?.userId || null;
    const draft = await AdmissionService.createApplicationDraft(req.body, userId);
    return ApiResponse.created(res, draft, 'Application draft initiated successfully');
  }),

  updateDraft: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const application = await AdmissionService.updateApplicationDraft(id, req.body);
    return ApiResponse.success(res, application, 'Application draft updated');
  }),

  getApplicationById: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const application = await AdmissionService.getApplicationById(id);
    return ApiResponse.success(res, application, 'Application details retrieved');
  }),

  getApplicationByNumber: asyncHandler(async (req, res) => {
    const { number } = req.params;
    const emailOrPhone = req.query.verify || null;
    const application = await AdmissionService.getApplicationByNumber(number, emailOrPhone);
    return ApiResponse.success(res, application, 'Application status retrieved');
  }),

  getApplications: asyncHandler(async (req, res) => {
    const applications = await AdmissionService.getApplications(req.query);
    return ApiResponse.success(res, applications, 'Applications list retrieved');
  }),

  submitApplication: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const application = await AdmissionService.validateAndSubmitApplication(id);
    return ApiResponse.success(res, application, 'Application submitted successfully');
  }),

  // 3. Documents
  uploadDocument: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const doc = await AdmissionService.uploadApplicationDocument(id, req.body);
    return ApiResponse.created(res, doc, 'Document uploaded for verification');
  }),

  verifyDocument: asyncHandler(async (req, res) => {
    const { documentId } = req.params;
    const reviewerId = req.user?.userId || 'officer-001';
    const doc = await AdmissionService.verifyApplicationDocument(documentId, reviewerId);
    return ApiResponse.success(res, doc, 'Document verified successfully');
  }),

  rejectDocument: asyncHandler(async (req, res) => {
    const { documentId } = req.params;
    const reviewerId = req.user?.userId || 'officer-001';
    const doc = await AdmissionService.rejectApplicationDocument(documentId, reviewerId, req.body.reason);
    return ApiResponse.success(res, doc, 'Document rejected with feedback');
  }),

  // 4. Eligibility
  evaluateEligibility: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const reviewerId = req.user?.userId || 'officer-001';
    const result = await AdmissionService.evaluateApplicationEligibility(id, reviewerId);
    return ApiResponse.success(res, result, 'Application eligibility evaluated');
  }),

  // 5. Merit List
  getMeritList: asyncHandler(async (req, res) => {
    const campaignId = req.query.campaign_id || 1;
    const meritList = await AdmissionService.generateMeritList(campaignId);
    return ApiResponse.success(res, meritList, 'Merit list generated');
  }),

  // 6. Offers & Enrollment
  issueOffer: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const issuerId = req.user?.userId || 'admin-001';
    const offer = await AdmissionService.issueAdmissionOffer(id, req.body, issuerId);
    return ApiResponse.created(res, offer, 'Official admission offer issued');
  }),

  acceptOffer: asyncHandler(async (req, res) => {
    const { offerId } = req.params;
    const offer = await AdmissionService.acceptAdmissionOffer(offerId);
    return ApiResponse.success(res, offer, 'Admission offer accepted by candidate');
  }),

  enrollStudent: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const enrolledBy = req.user?.userId || 'admin-001';
    const result = await AdmissionService.enrollStudent(id, req.body, enrolledBy);
    return ApiResponse.created(res, result, 'Student enrolled successfully');
  }),

  // 7. Dashboard
  getDashboardStats: asyncHandler(async (req, res) => {
    const campaignId = req.query.campaign_id ? Number(req.query.campaign_id) : null;
    const stats = await AdmissionService.getAdmissionDashboardStats(campaignId);
    return ApiResponse.success(res, stats, 'Admission dashboard metrics retrieved');
  }),
};
