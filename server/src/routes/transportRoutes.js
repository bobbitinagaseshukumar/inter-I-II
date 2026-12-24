import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { TransportV2Controller } from '../controllers/transport/transportControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  vehicleCategorySchema,
  vehicleSchema,
  vehicleDocumentSchema,
  verifyVehicleDocSchema,
  driverSchema,
  verifyDriverSchema,
  conductorSchema,
  routeSchema,
  routeStopSchema,
  assignRouteVehicleSchema,
  transportFeeConfigSchema,
  transportApplicationSchema,
  reviewApplicationSchema,
  facultyAssignmentSchema,
  tripCreateSchema,
  tripStatusUpdateSchema,
  transportAttendanceSchema,
  maintenanceSchema,
  maintenanceDecisionSchema,
  fuelRecordSchema,
  vehicleExpenseSchema,
  transportComplaintSchema,
  resolveComplaintSchema,
  transportSettingsSchema,
  busPassCreateSchema,
  busPassStatusSchema,
  gpsDeviceSchema,
  gpsLocationUpdateSchema,
} from '../validators/transport.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireAnyPortal = [
  authenticateToken,
  authorizeRole(
    ROLES.CHAIRMAN,
    ROLES.SUPER_ADMIN,
    ROLES.PRINCIPAL,
    ROLES.TRANSPORT_ADMIN,
    ROLES.ADMIN_STAFF,
    ROLES.FACULTY,
    ROLES.STUDENT,
    ROLES.PARENT,
    ROLES.DRIVER,
    ROLES.CONDUCTOR,
    ROLES.ACCOUNTANT
  ),
];

const requireTransportOps = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.TRANSPORT_ADMIN, ROLES.ADMIN_STAFF),
];

const requireTripActors = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.TRANSPORT_ADMIN, ROLES.ADMIN_STAFF, ROLES.DRIVER, ROLES.CONDUCTOR),
];

const requireFinanceView = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.TRANSPORT_ADMIN, ROLES.ACCOUNTANT),
];

const requireExecutive = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

// Metadata, Dashboard & Portal Self-Service
router.get('/v2/reference-options', ...requireAnyPortal, TransportV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireTransportOps, TransportV2Controller.getOverview);
router.get('/v2/my-overview', ...requireAnyPortal, TransportV2Controller.getMyOverview);

// Fleet Categories, Vehicles & Documents
router.post('/v2/categories', ...requireExecutive, wrapBody(vehicleCategorySchema), TransportV2Controller.saveVehicleCategory);
router.get('/v2/vehicles', ...requireAnyPortal, TransportV2Controller.listVehicles);
router.post('/v2/vehicles', ...requireTransportOps, wrapBody(vehicleSchema), TransportV2Controller.saveVehicle);
router.get('/v2/documents', ...requireTransportOps, TransportV2Controller.listVehicleDocuments);
router.post('/v2/documents', ...requireTransportOps, wrapBody(vehicleDocumentSchema), TransportV2Controller.uploadVehicleDocument);
router.patch('/v2/documents/:docId/verify', ...requireExecutive, wrapBody(verifyVehicleDocSchema), TransportV2Controller.verifyVehicleDocument);

// Drivers, Conductors & Transport Staff
router.get('/v2/drivers', ...requireTransportOps, TransportV2Controller.listDrivers);
router.post('/v2/drivers', ...requireTransportOps, wrapBody(driverSchema), TransportV2Controller.saveDriver);
router.patch('/v2/drivers/:driverId/verify', ...requireExecutive, wrapBody(verifyDriverSchema), TransportV2Controller.verifyDriver);
router.get('/v2/conductors', ...requireTransportOps, TransportV2Controller.listConductors);
router.post('/v2/conductors', ...requireTransportOps, wrapBody(conductorSchema), TransportV2Controller.saveConductor);

// Routes, Stops & Route-Vehicle Assignments
router.get('/v2/routes', ...requireAnyPortal, TransportV2Controller.listRoutes);
router.post('/v2/routes', ...requireTransportOps, wrapBody(routeSchema), TransportV2Controller.saveRoute);
router.post('/v2/routes/:routeId/stops', ...requireTransportOps, wrapBody(routeStopSchema), TransportV2Controller.saveRouteStop);
router.post('/v2/route-assignments', ...requireTransportOps, wrapBody(assignRouteVehicleSchema), TransportV2Controller.assignRouteVehicle);

// Applications, Approvals, Student & Faculty Assignments, Fee Integration
router.get('/v2/fee-configs', ...requireFinanceView, TransportV2Controller.listFeeConfigs);
router.post('/v2/fee-configs', ...requireExecutive, wrapBody(transportFeeConfigSchema), TransportV2Controller.saveFeeConfig);
router.get('/v2/fee-ledger', ...requireFinanceView, TransportV2Controller.getTransportFeeLedger);

router.get('/v2/applications', ...requireTransportOps, TransportV2Controller.listApplications);
router.post('/v2/applications', ...requireAnyPortal, wrapBody(transportApplicationSchema), TransportV2Controller.submitApplication);
router.post('/v2/applications/:appId/review', ...requireTransportOps, wrapBody(reviewApplicationSchema), TransportV2Controller.reviewApplication);
router.get('/v2/student-assignments', ...requireTransportOps, TransportV2Controller.listStudentAssignments);
router.get('/v2/faculty-assignments', ...requireTransportOps, TransportV2Controller.listFacultyAssignments);
router.post('/v2/faculty-assignments', ...requireTransportOps, wrapBody(facultyAssignmentSchema), TransportV2Controller.assignFacultyTransport);

// Daily Trips & Isolated Transport Attendance
router.get('/v2/trips', ...requireTripActors, TransportV2Controller.listTrips);
router.post('/v2/trips', ...requireTransportOps, wrapBody(tripCreateSchema), TransportV2Controller.createTrip);
router.patch('/v2/trips/:tripId', ...requireTripActors, wrapBody(tripStatusUpdateSchema), TransportV2Controller.updateTripStatus);
router.get('/v2/attendance', ...requireTripActors, TransportV2Controller.listAttendance);
router.post('/v2/attendance', ...requireTripActors, wrapBody(transportAttendanceSchema), TransportV2Controller.recordAttendance);

// Maintenance, Fuel & Expense Integration
router.get('/v2/maintenance', ...requireTransportOps, TransportV2Controller.listMaintenance);
router.post('/v2/maintenance', ...requireTripActors, wrapBody(maintenanceSchema), TransportV2Controller.createMaintenance);
router.patch('/v2/maintenance/:id/decision', ...requireExecutive, wrapBody(maintenanceDecisionSchema), TransportV2Controller.decideMaintenance);
router.get('/v2/fuel', ...requireFinanceView, TransportV2Controller.listFuelRecords);
router.post('/v2/fuel', ...requireTransportOps, wrapBody(fuelRecordSchema), TransportV2Controller.recordFuelPurchase);
router.get('/v2/expenses', ...requireFinanceView, TransportV2Controller.listVehicleExpenses);
router.post('/v2/expenses', ...requireFinanceView, wrapBody(vehicleExpenseSchema), TransportV2Controller.createVehicleExpense);

// Complaints, Settings & Audit History
router.get('/v2/complaints', ...requireAnyPortal, TransportV2Controller.listComplaints);
router.post('/v2/complaints', ...requireAnyPortal, wrapBody(transportComplaintSchema), TransportV2Controller.submitComplaint);
router.patch('/v2/complaints/:complaintId', ...requireTransportOps, wrapBody(resolveComplaintSchema), TransportV2Controller.resolveComplaint);

router.put('/v2/settings', ...requireExecutive, wrapBody(transportSettingsSchema), TransportV2Controller.updateSettings);
router.get('/v2/activity-logs', ...requireExecutive, TransportV2Controller.listActivityLogs);

// Digital Bus Passes & GPS Provider Integration
router.get('/v2/passes', ...requireTransportOps, TransportV2Controller.listPasses);
router.post('/v2/passes', ...requireTransportOps, wrapBody(busPassCreateSchema), TransportV2Controller.issuePass);
router.patch('/v2/passes/:passId/status', ...requireTransportOps, wrapBody(busPassStatusSchema), TransportV2Controller.updatePassStatus);

router.get('/v2/gps/status', ...requireTransportOps, TransportV2Controller.getGpsStatus);
router.post('/v2/gps/devices', ...requireExecutive, wrapBody(gpsDeviceSchema), TransportV2Controller.saveGpsDevice);
router.post('/v2/gps/location', ...requireTripActors, wrapBody(gpsLocationUpdateSchema), TransportV2Controller.recordGpsLocation);

export default router;
