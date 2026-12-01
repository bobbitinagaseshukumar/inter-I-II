/**
 * Academic Structure & Configuration REST Routes
 * Module 08
 */

import { Router } from 'express';
import { AcademicController } from '../controllers/academicController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { createAcademicYearSchema, createBranchSchema, createSectionSchema } from '../validators/erp.schemas.js';
import { ROLES } from '../config/roles.js';

const router = Router();

const requireAcademicAdmin = [
  authenticateToken,
  authorizeRole(ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

// Reports, Visual Tree & Audit
router.get('/hierarchy', AcademicController.getHierarchyTree);
router.get('/reports/overview', authenticateToken, AcademicController.getAcademicOverviewReport);
router.get('/audit-logs', ...requireAcademicAdmin, AcademicController.getAuditLogs);

// Academic Years
router.get('/years', AcademicController.getAcademicYears);
router.post('/years', ...requireAcademicAdmin, validateRequest(createAcademicYearSchema), AcademicController.createAcademicYear);
router.patch('/years/:id', ...requireAcademicAdmin, AcademicController.updateAcademicYear);
router.post('/years/:id/activate', ...requireAcademicAdmin, AcademicController.activateAcademicYear);
router.post('/years/:id/close', ...requireAcademicAdmin, AcademicController.closeAcademicYear);
router.post('/years/:id/archive', ...requireAcademicAdmin, AcademicController.archiveAcademicYear);

// Courses & Programs
router.get('/courses', AcademicController.getCourses);
router.post('/courses', ...requireAcademicAdmin, AcademicController.createCourse);

// Branches
router.get('/branches', AcademicController.getBranches);
router.post('/branches', ...requireAcademicAdmin, validateRequest(createBranchSchema), AcademicController.createBranch);
router.patch('/branches/:id', ...requireAcademicAdmin, AcademicController.updateBranch);
router.get('/branches/:id', AcademicController.getBranchById);

// Study Years & Sections
router.get('/study-years', AcademicController.getStudyYears);
router.post('/study-years', ...requireAcademicAdmin, AcademicController.createStudyYear);
router.get('/sections', AcademicController.getSections);
router.post('/sections', ...requireAcademicAdmin, validateRequest(createSectionSchema), AcademicController.createSection);
router.patch('/sections/:id', ...requireAcademicAdmin, AcademicController.updateSection);
router.post('/sections/:sectionId/students', ...requireAcademicAdmin, AcademicController.assignStudentToSection);

// Subjects & Categories
router.get('/subject-categories', AcademicController.getSubjectCategories);
router.get('/subjects', AcademicController.getSubjects);
router.post('/subjects', ...requireAcademicAdmin, AcademicController.createSubject);
router.patch('/subjects/:id', ...requireAcademicAdmin, AcademicController.updateSubject);

// Curriculums
router.get('/curriculums', AcademicController.getCurriculums);
router.post('/curriculums', ...requireAcademicAdmin, AcademicController.createCurriculum);
router.post('/curriculums/:id/subjects', ...requireAcademicAdmin, AcademicController.assignSubjectToCurriculum);

// Class Allocations & Faculty Responsibilities
router.get('/faculty-assignments', authenticateToken, AcademicController.getSubjectClassAssignments);
router.post('/faculty-assignments', ...requireAcademicAdmin, AcademicController.assignSubjectToSection);
router.post('/faculty-responsibilities', ...requireAcademicAdmin, AcademicController.assignFacultyResponsibility);

// Classrooms
router.get('/classrooms', AcademicController.getClassrooms);
router.post('/classrooms', ...requireAcademicAdmin, AcademicController.createClassroom);

export default router;
