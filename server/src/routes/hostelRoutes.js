import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { HostelV2Controller } from '../controllers/hostel/hostelControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  hostelBuildingSchema,
  blockSchema,
  floorSchema,
  roomSchema,
  bedSchema,
  hostelFeeConfigSchema,
  hostelAppSchema,
  reviewHostelAppSchema,
  allocateBedSchema,
  transferRequestSchema,
  transferDecisionSchema,
  vacatingRequestSchema,
  vacatingProcessSchema,
  wardenSchema,
  hostelStaffSchema,
  hostelAttendanceSchema,
  outpassSchema,
  outpassDecisionSchema,
  visitorSchema,
  visitorEventSchema,
  messFacilitySchema,
  messMenuSchema,
  messAttendanceSchema,
  messFeedbackSchema,
  hostelMaintSchema,
  hostelComplaintSchema,
  hostelDisciplineSchema,
  hostelIncidentSchema,
  hostelSettingsSchema,
} from '../validators/hostel.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireAnyPortal = [
  authenticateToken,
  authorizeRole(
    ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HOSTEL_ADMIN, ROLES.CHIEF_WARDEN,
    ROLES.WARDEN, ROLES.HOSTEL_SECURITY, ROLES.MESS_ADMIN, ROLES.ADMIN_STAFF,
    ROLES.STUDENT, ROLES.PARENT, ROLES.FACULTY, ROLES.ACCOUNTANT
  ),
];

const requireHostelOps = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HOSTEL_ADMIN, ROLES.CHIEF_WARDEN, ROLES.WARDEN, ROLES.ADMIN_STAFF),
];

const requireExecutiveOrAdmin = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HOSTEL_ADMIN, ROLES.CHIEF_WARDEN),
];

const requireExecutive = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

const requireGateAndOps = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HOSTEL_ADMIN, ROLES.CHIEF_WARDEN, ROLES.WARDEN, ROLES.HOSTEL_SECURITY),
];

const requireMessAndOps = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HOSTEL_ADMIN, ROLES.CHIEF_WARDEN, ROLES.MESS_ADMIN),
];

router.get('/v2/reference-options', ...requireAnyPortal, HostelV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireHostelOps, HostelV2Controller.getOverview);
router.get('/v2/my-overview', ...requireAnyPortal, HostelV2Controller.getMyOverview);

// Buildings, Blocks, Floors, Rooms, Beds
router.post('/v2/hostels', ...requireExecutiveOrAdmin, wrapBody(hostelBuildingSchema), HostelV2Controller.saveHostel);
router.post('/v2/blocks', ...requireExecutiveOrAdmin, wrapBody(blockSchema), HostelV2Controller.saveBlock);
router.post('/v2/floors', ...requireExecutiveOrAdmin, wrapBody(floorSchema), HostelV2Controller.saveFloor);
router.get('/v2/rooms', ...requireAnyPortal, HostelV2Controller.listRooms);
router.post('/v2/rooms', ...requireExecutiveOrAdmin, wrapBody(roomSchema), HostelV2Controller.saveRoom);
router.get('/v2/beds', ...requireHostelOps, HostelV2Controller.listBeds);
router.post('/v2/beds', ...requireExecutiveOrAdmin, wrapBody(bedSchema), HostelV2Controller.saveBed);

// Fee Configs, Applications, Allocations, Transfers, Vacating
router.get('/v2/fee-configs', ...requireAnyPortal, HostelV2Controller.listFeeConfigs);
router.post('/v2/fee-configs', ...requireExecutive, wrapBody(hostelFeeConfigSchema), HostelV2Controller.saveFeeConfig);

router.get('/v2/applications', ...requireHostelOps, HostelV2Controller.listApplications);
router.post('/v2/applications', ...requireAnyPortal, wrapBody(hostelAppSchema), HostelV2Controller.submitApplication);
router.post('/v2/applications/:appId/review', ...requireExecutiveOrAdmin, wrapBody(reviewHostelAppSchema), HostelV2Controller.reviewApplication);

router.get('/v2/allocations', ...requireHostelOps, HostelV2Controller.listAllocations);
router.post('/v2/allocations', ...requireExecutiveOrAdmin, wrapBody(allocateBedSchema), HostelV2Controller.allocateBed);

router.get('/v2/transfers', ...requireHostelOps, HostelV2Controller.listTransfers);
router.post('/v2/transfers', ...requireAnyPortal, wrapBody(transferRequestSchema), HostelV2Controller.createTransfer);
router.post('/v2/transfers/:reqId/decision', ...requireExecutiveOrAdmin, wrapBody(transferDecisionSchema), HostelV2Controller.decideTransfer);

router.get('/v2/vacating', ...requireHostelOps, HostelV2Controller.listVacating);
router.post('/v2/vacating', ...requireAnyPortal, wrapBody(vacatingRequestSchema), HostelV2Controller.submitVacating);
router.post('/v2/vacating/:vacId/process', ...requireHostelOps, wrapBody(vacatingProcessSchema), HostelV2Controller.processVacating);

// Wardens & Staff
router.get('/v2/wardens', ...requireHostelOps, HostelV2Controller.listWardens);
router.post('/v2/wardens', ...requireExecutiveOrAdmin, wrapBody(wardenSchema), HostelV2Controller.saveWarden);
router.get('/v2/staff', ...requireHostelOps, HostelV2Controller.listStaff);
router.post('/v2/staff', ...requireExecutiveOrAdmin, wrapBody(hostelStaffSchema), HostelV2Controller.saveStaff);

// Attendance & Outpass (Parent Consent + Gate Exit/Return)
router.get('/v2/attendance', ...requireHostelOps, HostelV2Controller.listAttendance);
router.post('/v2/attendance', ...requireHostelOps, wrapBody(hostelAttendanceSchema), HostelV2Controller.markAttendance);

router.get('/v2/outpasses', ...requireGateAndOps, HostelV2Controller.listOutpasses);
router.post('/v2/outpasses', ...requireAnyPortal, wrapBody(outpassSchema), HostelV2Controller.requestOutpass);
router.post('/v2/outpasses/:outId/action', ...requireAnyPortal, wrapBody(outpassDecisionSchema), HostelV2Controller.decideOutpass);

// Visitors & Mess Operations
router.get('/v2/visitors', ...requireGateAndOps, HostelV2Controller.listVisitors);
router.post('/v2/visitors', ...requireGateAndOps, wrapBody(visitorSchema), HostelV2Controller.registerVisitor);
router.post('/v2/visitors/:visitorId/event', ...requireGateAndOps, wrapBody(visitorEventSchema), HostelV2Controller.processVisitorEvent);

router.get('/v2/mess', ...requireAnyPortal, HostelV2Controller.listMessData);
router.post('/v2/mess/facilities', ...requireMessAndOps, wrapBody(messFacilitySchema), HostelV2Controller.saveMessFacility);
router.post('/v2/mess/menus', ...requireMessAndOps, wrapBody(messMenuSchema), HostelV2Controller.publishMessMenu);
router.post('/v2/mess/attendance', ...requireMessAndOps, wrapBody(messAttendanceSchema), HostelV2Controller.markMessAttendance);
router.post('/v2/mess/feedback', ...requireAnyPortal, wrapBody(messFeedbackSchema), HostelV2Controller.submitMessFeedback);

// Maintenance, Complaints, Discipline, Incidents & Settings
router.get('/v2/maintenance-safety', ...requireAnyPortal, HostelV2Controller.listMaintenanceAndSafety);
router.post('/v2/maintenance', ...requireHostelOps, wrapBody(hostelMaintSchema), HostelV2Controller.createMaintenance);
router.post('/v2/complaints', ...requireAnyPortal, wrapBody(hostelComplaintSchema), HostelV2Controller.submitComplaint);
router.post('/v2/discipline', ...requireHostelOps, wrapBody(hostelDisciplineSchema), HostelV2Controller.createDiscipline);
router.post('/v2/incidents', ...requireGateAndOps, wrapBody(hostelIncidentSchema), HostelV2Controller.createIncident);
router.put('/v2/settings', ...requireExecutive, wrapBody(hostelSettingsSchema), HostelV2Controller.updateSettings);

export default router;
