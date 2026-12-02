import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { ClassroomV2Controller } from '../controllers/classroom/classroomControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import {
  classroomWorkSchema,
  extendDeadlineSchema,
  submitWorkSchema,
  evaluateSubmissionSchema,
  studyMaterialSchema,
  subjectUnitSchema,
  resourceCategorySchema,
  projectWorkSchema,
  projectGroupSchema,
  projectGroupSubmitSchema,
  projectGroupEvaluateSchema,
  questionPaperV2Schema,
  classAnnouncementSchema,
  doubtCreateSchema,
  doubtResponseSchema,
  classroomSettingsSchema,
} from '../validators/classroom.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireAcademic = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY)];
const requirePortalView = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.STUDENT, ROLES.PARENT)];

// Metadata & Live Overview
router.get('/v2/reference-options', ...requirePortalView, ClassroomV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requirePortalView, ClassroomV2Controller.getOverview);

// Homework, Assignments & Practicals + Deadlines + Submissions + Evaluations
router.get('/v2/work', ...requirePortalView, ClassroomV2Controller.listWork);
router.post('/v2/work', ...requireAcademic, enforceIdempotency(), wrapBody(classroomWorkSchema), ClassroomV2Controller.createWork);
router.post('/v2/work/:homeworkId/extend-deadline', ...requireAcademic, wrapBody(extendDeadlineSchema), ClassroomV2Controller.extendDeadline);
router.post('/v2/work/:homeworkId/submit', authenticateToken, authorizeRole(ROLES.STUDENT), wrapBody(submitWorkSchema), ClassroomV2Controller.submitWork);

router.get('/v2/submissions', ...requirePortalView, ClassroomV2Controller.listSubmissions);
router.post('/v2/submissions/:submissionId/evaluate', ...requireAcademic, wrapBody(evaluateSubmissionSchema), ClassroomV2Controller.evaluateSubmission);

// Categories, Subject Units, Study Materials & Video Resources
router.post('/v2/categories', ...requireAcademic, wrapBody(resourceCategorySchema), ClassroomV2Controller.saveCategory);
router.post('/v2/units', ...requireAcademic, wrapBody(subjectUnitSchema), ClassroomV2Controller.saveUnit);
router.get('/v2/materials', ...requirePortalView, ClassroomV2Controller.listMaterials);
router.post('/v2/materials', ...requireAcademic, enforceIdempotency(), wrapBody(studyMaterialSchema), ClassroomV2Controller.publishMaterial);

// Project Work, Groups & Submissions
router.get('/v2/projects', ...requirePortalView, ClassroomV2Controller.listProjects);
router.post('/v2/projects', ...requireAcademic, wrapBody(projectWorkSchema), ClassroomV2Controller.createProject);
router.post('/v2/projects/:projectId/groups', ...requireAcademic, wrapBody(projectGroupSchema), ClassroomV2Controller.createProjectGroup);
router.post('/v2/project-groups/:groupId/submit', authenticateToken, authorizeRole(ROLES.STUDENT), wrapBody(projectGroupSubmitSchema), ClassroomV2Controller.submitProjectGroup);
router.post('/v2/project-groups/:groupId/evaluate', ...requireAcademic, wrapBody(projectGroupEvaluateSchema), ClassroomV2Controller.evaluateProjectGroup);

// Question Papers & Important Questions (With Visibility Gating)
router.get('/v2/question-papers', ...requirePortalView, ClassroomV2Controller.listQuestionPapers);
router.post('/v2/question-papers', ...requireAcademic, wrapBody(questionPaperV2Schema), ClassroomV2Controller.publishQuestionPaper);

// Announcements, Private Doubts & Parent Overview
router.get('/v2/announcements', ...requirePortalView, ClassroomV2Controller.listAnnouncements);
router.post('/v2/announcements', ...requireAcademic, wrapBody(classAnnouncementSchema), ClassroomV2Controller.createAnnouncement);

router.get('/v2/doubts', ...requirePortalView, ClassroomV2Controller.listDoubts);
router.post('/v2/doubts', authenticateToken, authorizeRole(ROLES.STUDENT), wrapBody(doubtCreateSchema), ClassroomV2Controller.submitDoubt);
router.post('/v2/doubts/:doubtId/reply', ...requirePortalView, wrapBody(doubtResponseSchema), ClassroomV2Controller.replyDoubt);

router.get('/v2/parent/overview', authenticateToken, authorizeRole(ROLES.PARENT, ROLES.CHAIRMAN, ROLES.PRINCIPAL, ROLES.SUPER_ADMIN), ClassroomV2Controller.getParentOverview);

// Reports, Settings & Audit Trail
router.get('/v2/reports', ...requireAcademic, ClassroomV2Controller.getReports);
router.get('/v2/activity', ...requireExecutive, ClassroomV2Controller.listActivity);
router.put('/v2/settings', ...requireChairman, wrapBody(classroomSettingsSchema), ClassroomV2Controller.updateSettings);

export default router;
