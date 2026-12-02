import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { timetableController } from '../controllers/timetableController.js';
import * as engineController from '../controllers/timetableEngineController.js';
import { TimetableV2Controller } from '../controllers/timetable/timetableControllerV2.js';
import { authenticateToken, authorizeRole, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import {
  timetableConfigSchema,
  periodSchema,
  holidayEventSchema,
  classroomSchema,
  slotAssignSchema,
  subjectRequirementSchema,
  generateScheduleSchema,
  roomAllocationSchema,
  substitutionSchema,
  templateSchema,
  publishWorkflowSchema,
  timetableSettingsSchema,
  workingSettingsSchema,
  labSchema,
  facultyAvailabilitySchema,
  roomAvailabilitySchema,
  changeRequestSchema,
  changeDecisionSchema,
  copyDayTimetableSchema,
} from '../validators/timetable.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireViewers = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.DEPARTMENT_HEAD, ROLES.LAB_STAFF, ROLES.FACULTY, ROLES.STUDENT, ROLES.PARENT)];
const requireAcademic = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.DEPARTMENT_HEAD, ROLES.LAB_STAFF, ROLES.FACULTY)];

// ==========================================
// PROMPT 8: COMPLETE ENTERPRISE TIMETABLE APIs
// ==========================================
router.get('/v2/reference-options', ...requireAcademic, TimetableV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireAcademic, TimetableV2Controller.getOverview);

// Configs & Creation
router.get('/v2/configs', ...requireViewers, TimetableV2Controller.listConfigs);
router.post('/v2/configs', ...requireExecutive, enforceIdempotency(), wrapBody(timetableConfigSchema), TimetableV2Controller.createConfig);

// Period Management
router.get('/v2/periods', ...requireViewers, TimetableV2Controller.listPeriods);
router.post('/v2/periods', ...requireExecutive, enforceIdempotency(), wrapBody(periodSchema), TimetableV2Controller.createPeriod);
router.put('/v2/periods/:id', ...requireExecutive, wrapBody(periodSchema), TimetableV2Controller.updatePeriod);

// Working Days, Timing Rules & Holidays
router.get('/v2/calendar', ...requireViewers, TimetableV2Controller.listCalendar);
router.put('/v2/working-settings', ...requireExecutive, wrapBody(workingSettingsSchema), TimetableV2Controller.saveWorkingSettings);
router.post('/v2/holidays', ...requireExecutive, enforceIdempotency(), wrapBody(holidayEventSchema), TimetableV2Controller.createHoliday);

// Classroom, Lab & Availability Management
router.get('/v2/classrooms', ...requireAcademic, TimetableV2Controller.listClassrooms);
router.post('/v2/classrooms', ...requireExecutive, enforceIdempotency(), wrapBody(classroomSchema), TimetableV2Controller.createClassroom);
router.put('/v2/classrooms/:id', ...requireExecutive, wrapBody(classroomSchema), TimetableV2Controller.updateClassroom);
router.get('/v2/labs', ...requireAcademic, TimetableV2Controller.listLabs);
router.post('/v2/labs', ...requireExecutive, enforceIdempotency(), wrapBody(labSchema), TimetableV2Controller.upsertLab);
router.put('/v2/labs/:id', ...requireExecutive, wrapBody(labSchema), TimetableV2Controller.upsertLab);
router.get('/v2/faculty-availability', ...requireAcademic, TimetableV2Controller.listFacultyAvailability);
router.post('/v2/faculty-availability', ...requireExecutive, wrapBody(facultyAvailabilitySchema), TimetableV2Controller.saveFacultyAvailability);
router.delete('/v2/faculty-availability/:id', ...requireExecutive, TimetableV2Controller.deleteFacultyAvailability);
router.get('/v2/room-availability', ...requireAcademic, TimetableV2Controller.listRoomAvailability);
router.post('/v2/room-availability', ...requireExecutive, wrapBody(roomAvailabilitySchema), TimetableV2Controller.saveRoomAvailability);
router.delete('/v2/room-availability/:id', ...requireExecutive, TimetableV2Controller.deleteRoomAvailability);
router.get('/v2/room-allocations', ...requireAcademic, TimetableV2Controller.listRoomAllocations);
router.post('/v2/room-allocations', ...requireExecutive, enforceIdempotency(), wrapBody(roomAllocationSchema), TimetableV2Controller.allocateRoom);

// Subject Requirements & Schedule Editor
router.get('/v2/subject-requirements', ...requireAcademic, TimetableV2Controller.listSubjectRequirements);
router.post('/v2/subject-requirements', ...requireExecutive, wrapBody(subjectRequirementSchema), TimetableV2Controller.upsertSubjectRequirement);

router.get('/v2/entries', ...requireAcademic, TimetableV2Controller.listEntries);
router.post('/v2/entries', ...requireExecutive, wrapBody(slotAssignSchema), TimetableV2Controller.assignSlot);
router.post('/v2/entries/copy-day', ...requireExecutive, wrapBody(copyDayTimetableSchema), TimetableV2Controller.copyDayTimetable);
router.delete('/v2/entries/:entryId', ...requireExecutive, TimetableV2Controller.removeSlot);

// CSP Constraint Solver & Backend Conflict Detection
router.post('/v2/generate', ...requireExecutive, wrapBody(generateScheduleSchema), TimetableV2Controller.generateSchedule);
router.get('/v2/conflicts', ...requireAcademic, TimetableV2Controller.detectConflicts);

// Portal-Scoped Personal Views (Student / Parent Published + Faculty Teaching Schedule)
router.get('/v2/portal/my-timetable', ...requireViewers, TimetableV2Controller.getPortalSchedule);
router.get('/my-schedule', authenticateToken, TimetableV2Controller.getPortalSchedule);

// Substitutions
router.get('/v2/substitutions/candidates', ...requireExecutive, TimetableV2Controller.getSubstitutionCandidates);
router.get('/v2/substitutions', ...requireAcademic, TimetableV2Controller.listSubstitutions);
router.post('/v2/substitutions', ...requireExecutive, enforceIdempotency(), wrapBody(substitutionSchema), TimetableV2Controller.createSubstitution);

// Templates
router.get('/v2/templates', ...requireExecutive, TimetableV2Controller.listTemplates);
router.post('/v2/templates', ...requireExecutive, enforceIdempotency(), wrapBody(templateSchema), TimetableV2Controller.createTemplate);
router.post('/v2/templates/:templateId/apply', ...requireExecutive, TimetableV2Controller.applyTemplate);

// Publishing, Approvals, Change Requests, Versions, Reports, Settings
router.post('/v2/configs/:configId/workflow', ...requireExecutive, wrapBody(publishWorkflowSchema), TimetableV2Controller.transitionWorkflow);
router.get('/v2/versions/compare', ...requireAcademic, TimetableV2Controller.compareVersions);
router.get('/v2/change-requests', ...requireAcademic, TimetableV2Controller.listChangeRequests);
router.post('/v2/change-requests', ...requireAcademic, wrapBody(changeRequestSchema), TimetableV2Controller.createChangeRequest);
router.post('/v2/change-requests/:id/decision', ...requireExecutive, wrapBody(changeDecisionSchema), TimetableV2Controller.decideChangeRequest);
router.get('/v2/history', ...requireAcademic, TimetableV2Controller.getHistory);
router.get('/v2/reports', ...requireAcademic, TimetableV2Controller.getReports);
router.put('/v2/settings', ...requireChairman, wrapBody(timetableSettingsSchema), TimetableV2Controller.updateSettings);

// ==========================================
// LEGACY / BACKWARDS-COMPATIBLE TIMETABLE ROUTES (Secured)
// ==========================================
router.get('/working-settings', authenticateToken, engineController.getWorkingSettings);
router.post('/working-settings', authenticateToken, requireRole('principal', 'chairman', 'superadmin'), engineController.updateWorkingSettings);
router.get('/periods', authenticateToken, engineController.getPeriods);
router.post('/periods', authenticateToken, requireRole('principal', 'chairman', 'superadmin'), engineController.savePeriod);
router.post('/periods/bulk', authenticateToken, requireRole('principal', 'chairman', 'superadmin'), engineController.bulkSavePeriods);
router.get('/sections', authenticateToken, engineController.getSections);
router.get('/subject-requirements', authenticateToken, engineController.getSubjectRequirements);
router.post('/subject-requirements', authenticateToken, requireRole('principal', 'chairman', 'superadmin'), engineController.saveSubjectRequirement);
router.post('/generate', authenticateToken, requireRole('principal', 'chairman', 'superadmin'), engineController.generateTimetable);
router.get('/generation-jobs/:id', authenticateToken, engineController.getJobDetails);
router.post('/entries/move', authenticateToken, requireRole('principal', 'chairman', 'superadmin'), engineController.moveOrSwapEntry);
router.post('/configs/:id/publish', authenticateToken, requireRole('principal', 'chairman', 'superadmin'), engineController.publishTimetable);
router.get('/configs/:id/versions', authenticateToken, engineController.getVersions);
router.get('/entries', authenticateToken, engineController.getScheduleEntries);
router.get('/my/faculty', authenticateToken, requireRole('faculty', 'principal', 'chairman', 'superadmin'), engineController.getFacultySchedule);
router.get('/my/student', authenticateToken, engineController.getStudentSchedule);

router.get('/configs', authenticateToken, timetableController.getConfigs);
router.post('/configs', authenticateToken, requireRole('principal', 'chairman', 'superadmin'), timetableController.createConfig);
router.post('/validate', authenticateToken, timetableController.validateSchedule);
router.get('/substitutions', authenticateToken, timetableController.getSubstitutions);
router.post('/substitutions', authenticateToken, requireRole('principal', 'chairman', 'superadmin'), timetableController.createSubstitution);

export default router;
