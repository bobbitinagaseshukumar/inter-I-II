/**
 * Academic Structure & Configuration REST Routes
 * Module 08
 */

import { Router } from 'express';
import { AcademicController } from '../controllers/academicController.js';

const router = Router();

// Reports, Visual Tree & Audit
router.get('/hierarchy', AcademicController.getHierarchyTree);
router.get('/reports/overview', AcademicController.getAcademicOverviewReport);
router.get('/audit-logs', AcademicController.getAuditLogs);

// Academic Years
router.get('/years', AcademicController.getAcademicYears);
router.post('/years', AcademicController.createAcademicYear);
router.patch('/years/:id', AcademicController.updateAcademicYear);
router.post('/years/:id/activate', AcademicController.activateAcademicYear);
router.post('/years/:id/close', AcademicController.closeAcademicYear);
router.post('/years/:id/archive', AcademicController.archiveAcademicYear);

// Courses & Programs
router.get('/courses', AcademicController.getCourses);
router.post('/courses', AcademicController.createCourse);

// Branches
router.get('/branches', AcademicController.getBranches);
router.post('/branches', AcademicController.createBranch);
router.patch('/branches/:id', AcademicController.updateBranch);
router.get('/branches/:id', AcademicController.getBranchById);

// Study Years & Sections
router.get('/study-years', AcademicController.getStudyYears);
router.post('/study-years', AcademicController.createStudyYear);
router.get('/sections', AcademicController.getSections);
router.post('/sections', AcademicController.createSection);
router.patch('/sections/:id', AcademicController.updateSection);
router.post('/sections/:sectionId/students', AcademicController.assignStudentToSection);

// Subjects & Categories
router.get('/subject-categories', AcademicController.getSubjectCategories);
router.get('/subjects', AcademicController.getSubjects);
router.post('/subjects', AcademicController.createSubject);
router.patch('/subjects/:id', AcademicController.updateSubject);

// Curriculums
router.get('/curriculums', AcademicController.getCurriculums);
router.post('/curriculums', AcademicController.createCurriculum);
router.post('/curriculums/:id/subjects', AcademicController.assignSubjectToCurriculum);

// Class Allocations & Faculty Responsibilities
router.get('/faculty-assignments', AcademicController.getSubjectClassAssignments);
router.post('/faculty-assignments', AcademicController.assignSubjectToSection);
router.post('/faculty-responsibilities', AcademicController.assignFacultyResponsibility);

// Classrooms
router.get('/classrooms', AcademicController.getClassrooms);
router.post('/classrooms', AcademicController.createClassroom);

export default router;
