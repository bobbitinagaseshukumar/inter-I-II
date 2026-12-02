import { Router } from 'express';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { SectionController } from '../controllers/section/sectionController.js';
import {
  sectionCreateWizardSchema,
  sectionUpdateSchema,
  sectionLifecycleSchema,
  sectionCapacitySchema,
  sectionTeacherAssignSchema,
  sectionSubjectAssignSchema,
  classroomSchema,
  sectionClassroomAssignSchema,
  studentAllocateSchema,
  studentBulkAllocateSchema,
  studentTransferSchema,
  rollNumberSettingsSchema,
  rollNumberManualSchema,
  sectionCustomFieldSchema,
  sectionCustomValuesSchema,
  sectionSettingsSchema,
} from '../validators/section.schemas.js';

const router = Router();

const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireAcademicRead = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMIN_STAFF, ROLES.FACULTY),
];
const requireFinanceRead = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ACCOUNTANT),
];

// Master dashboard, list, reference & comparison
router.get('/sections/dashboard', ...requireAcademicRead, SectionController.getDashboard);
router.get('/sections/archives', ...requireExecutive, SectionController.listArchived);
router.get('/sections/reference-options', ...requireAcademicRead, SectionController.getReferenceOptions);
router.get('/sections/compare', ...requireExecutive, SectionController.compareSections);
router.get('/sections/settings', ...requireExecutive, SectionController.getSettings);
router.put('/sections/settings', ...requireChairman, validateRequest(sectionSettingsSchema), SectionController.updateSettings);

// Collection views across sections
router.get('/sections/unallocated-students', ...requireExecutive, SectionController.getUnallocatedStudents);
router.get('/sections/teachers', ...requireAcademicRead, SectionController.listTeachers);
router.get('/sections/subjects', ...requireAcademicRead, SectionController.listSubjects);
router.get('/sections/attendance', ...requireAcademicRead, SectionController.getAttendance);
router.get('/sections/examinations', ...requireAcademicRead, SectionController.getExaminations);
router.get('/sections/fees', ...requireFinanceRead, SectionController.getFees);

// Section Teacher & Subject Direct Patch Routes
router.patch('/section-teachers/:assignmentId/end', ...requireExecutive, SectionController.endTeacher);
router.patch('/section-subjects/:assignmentId', ...requireExecutive, SectionController.updateSubjectAssignment);

// Classrooms
router.get('/classrooms', ...requireAcademicRead, SectionController.listClassrooms);
router.post('/classrooms', ...requireExecutive, enforceIdempotency(), validateRequest(classroomSchema), SectionController.createClassroom);
router.patch('/classrooms/:classroomId', ...requireExecutive, SectionController.updateClassroom);

// Section Transfers
router.get('/section-transfers', ...requireExecutive, SectionController.listTransfers);
router.post('/section-transfers', ...requireExecutive, enforceIdempotency(), validateRequest(studentTransferSchema), SectionController.createTransfer);
router.post('/section-transfers/:transferId/approve', ...requireExecutive, SectionController.approveTransfer);
router.post('/section-transfers/:transferId/reject', ...requireExecutive, SectionController.rejectTransfer);

// Section Custom Fields
router.get('/section-custom-fields', ...requireAcademicRead, SectionController.listCustomFields);
router.post('/section-custom-fields', ...requireChairman, enforceIdempotency(), validateRequest(sectionCustomFieldSchema), SectionController.createCustomField);
router.patch('/section-custom-fields/:fieldId', ...requireChairman, SectionController.updateCustomField);

// Section Master CRUD
router.get('/sections', ...requireAcademicRead, SectionController.listSections);
router.post('/sections', ...requireExecutive, enforceIdempotency(), validateRequest(sectionCreateWizardSchema), SectionController.createSection);

// Per-Section Routes
router.get('/sections/:id', authenticateToken, SectionController.getSummary);
router.get('/sections/:id/summary', authenticateToken, SectionController.getSummary);
router.patch('/sections/:id', ...requireExecutive, validateRequest(sectionUpdateSchema), SectionController.updateSection);
router.post('/sections/:id/activate', ...requireExecutive, validateRequest(sectionLifecycleSchema), SectionController.activateSection);
router.post('/sections/:id/deactivate', ...requireExecutive, validateRequest(sectionLifecycleSchema), SectionController.deactivateSection);
router.post('/sections/:id/archive', ...requireChairman, validateRequest(sectionLifecycleSchema), SectionController.archiveSection);
router.post('/sections/:id/restore', ...requireChairman, validateRequest(sectionLifecycleSchema), SectionController.restoreSection);

// Capacity
router.get('/sections/:id/capacity', ...requireAcademicRead, SectionController.getCapacity);
router.patch('/sections/:id/capacity', ...requireExecutive, validateRequest(sectionCapacitySchema), SectionController.updateCapacity);

// Student Allocation & Roll Numbers
router.get('/sections/:id/students', ...requireAcademicRead, SectionController.getSectionStudents);
router.post('/sections/:id/allocate-students', ...requireExecutive, enforceIdempotency(), validateRequest(studentAllocateSchema), SectionController.allocateStudent);
router.post('/sections/:id/bulk-allocate', ...requireExecutive, validateRequest(studentBulkAllocateSchema), SectionController.bulkAllocateStudents);
router.get('/sections/:id/roll-number-settings', ...requireAcademicRead, SectionController.getRollSettings);
router.patch('/sections/:id/roll-number-settings', ...requireExecutive, validateRequest(rollNumberSettingsSchema), SectionController.updateRollSettings);
router.post('/sections/:id/generate-roll-numbers', ...requireExecutive, SectionController.generateMissingRollNumbers);
router.post('/sections/:id/manual-roll-number', ...requireExecutive, validateRequest(rollNumberManualSchema), SectionController.assignManualRollNumber);

// Faculty, Subjects, Classroom Assignment
router.get('/sections/:id/teachers', ...requireAcademicRead, SectionController.listTeachers);
router.post('/sections/:id/teachers', ...requireExecutive, validateRequest(sectionTeacherAssignSchema), SectionController.assignTeacher);
router.get('/sections/:id/subjects', ...requireAcademicRead, SectionController.listSubjects);
router.post('/sections/:id/subjects', ...requireExecutive, validateRequest(sectionSubjectAssignSchema), SectionController.assignSubject);
router.post('/sections/:id/classroom-assignment', ...requireExecutive, validateRequest(sectionClassroomAssignSchema), SectionController.assignClassroom);

// Academic Views, Custom Values & Audits
router.get('/sections/:id/timetable', authenticateToken, SectionController.getTimetable);
router.get('/sections/:id/attendance', ...requireAcademicRead, SectionController.getAttendance);
router.get('/sections/:id/examinations', ...requireAcademicRead, SectionController.getExaminations);
router.get('/sections/:id/fees', ...requireFinanceRead, SectionController.getFees);
router.get('/sections/:id/documents', ...requireAcademicRead, SectionController.getDocuments);
router.get('/sections/:id/audit-logs', ...requireExecutive, SectionController.getAuditLogs);
router.put('/sections/:id/custom-values', ...requireExecutive, validateRequest(sectionCustomValuesSchema), SectionController.saveCustomValues);

export default router;
