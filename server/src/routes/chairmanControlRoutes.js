import { Router } from 'express';
import { ChairmanControlController } from '../controllers/chairmanControlController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { createFullStudentSchema, complaintCreateSchema } from '../validators/erp.schemas.js';
import { ROLES } from '../config/roles.js';

const router = Router();

const requireExecutive = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

const requireChairmanOnly = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

// Executive Overview
router.get('/overview', ...requireExecutive, ChairmanControlController.getExecutiveOverview);

// Complete Student Enrollment & Full Dossier
router.post('/students', ...requireExecutive, enforceIdempotency(), validateRequest(createFullStudentSchema), ChairmanControlController.createFullStudent);
router.get('/students/:id/dossier', ...requireExecutive, ChairmanControlController.getStudentFullDossier);

// Faculty & Staff
router.get('/faculty', ...requireExecutive, ChairmanControlController.listFacultyAndStaff);
router.post('/faculty', ...requireExecutive, ChairmanControlController.createFacultyMember);

// Accountants
router.get('/accountants', ...requireChairmanOnly, ChairmanControlController.listAccountants);
router.post('/accountants', ...requireChairmanOnly, ChairmanControlController.createAccountant);

// Admission Campaigns Complete Controls
router.patch('/campaigns/:id', ...requireExecutive, ChairmanControlController.updateAdmissionCampaign);

// Official Email Centre
router.get('/emails', ...requireExecutive, ChairmanControlController.listEmailLogs);
router.post('/emails/send', ...requireExecutive, ChairmanControlController.sendOfficialEmail);
router.post('/emails/:id/retry', ...requireExecutive, ChairmanControlController.retryEmailLog);

// Complaints (Authenticated multi-role create & view own; Executive view all + resolve)
router.get('/complaints', authenticateToken, ChairmanControlController.listComplaints);
router.post('/complaints', authenticateToken, validateRequest(complaintCreateSchema), ChairmanControlController.createComplaint);
router.patch('/complaints/:id', ...requireExecutive, ChairmanControlController.updateComplaint);

// Toppers & Achievements
router.get('/toppers', ...requireExecutive, ChairmanControlController.listToppers);
router.post('/toppers', ...requireExecutive, ChairmanControlController.createTopper);
router.patch('/toppers/:id', ...requireExecutive, ChairmanControlController.updateTopper);

// Media Library & Gallery
router.get('/media', ...requireExecutive, ChairmanControlController.listMediaAssets);
router.post('/media', ...requireExecutive, ChairmanControlController.createMediaAsset);
router.patch('/media/:id', ...requireExecutive, ChairmanControlController.updateMediaAsset);
router.delete('/media/:id', ...requireExecutive, ChairmanControlController.deleteMediaAsset);

// Role Permissions & Executive Reports
router.get('/permissions', ...requireChairmanOnly, ChairmanControlController.getRolePermissions);
router.put('/permissions', ...requireChairmanOnly, ChairmanControlController.upsertRolePermission);
router.get('/reports/:type', ...requireExecutive, ChairmanControlController.generateExecutiveReport);

// Custom Dynamic Modules
router.get('/custom-modules', authenticateToken, ChairmanControlController.listCustomModules);
router.post('/custom-modules', ...requireChairmanOnly, ChairmanControlController.createCustomModule);
router.post('/custom-modules/:moduleId/fields', ...requireChairmanOnly, ChairmanControlController.addCustomModuleField);
router.get('/custom-modules/:slug/records', authenticateToken, ChairmanControlController.listCustomModuleRecords);
router.post('/custom-modules/:slug/records', authenticateToken, ChairmanControlController.createCustomModuleRecord);
router.patch('/custom-modules/records/:recordId', authenticateToken, ChairmanControlController.updateCustomModuleRecord);

export default router;
