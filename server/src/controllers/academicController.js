/**
 * Academic Structure & Configuration Controller
 * Module 08
 */

import { AcademicService } from '../services/academic.service.js';
import { ApiResponse } from '../utils/apiResponse.js';

export class AcademicController {
  // Academic Years
  static async getAcademicYears(req, res, next) {
    try {
      const data = await AcademicService.getAcademicYears();
      return res.status(200).json(new ApiResponse(200, data, 'Academic years fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async createAcademicYear(req, res, next) {
    try {
      const data = await AcademicService.createAcademicYear(req.body, req.user?.userId || req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Academic year created successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateAcademicYear(req, res, next) {
    try {
      const data = await AcademicService.updateAcademicYear(req.params.id, req.body, req.user?.userId || req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Academic year updated successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async activateAcademicYear(req, res, next) {
    try {
      const data = await AcademicService.activateAcademicYear(req.params.id, req.user?.userId || req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Academic year activated successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async closeAcademicYear(req, res, next) {
    try {
      const data = await AcademicService.closeAcademicYear(req.params.id, req.user?.userId || req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Academic year closed successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async archiveAcademicYear(req, res, next) {
    try {
      const data = await AcademicService.archiveAcademicYear(req.params.id, req.user?.userId || req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Academic year archived safely.'));
    } catch (err) {
      next(err);
    }
  }

  // Courses
  static async getCourses(req, res, next) {
    try {
      const data = await AcademicService.getCourses();
      return res.status(200).json(new ApiResponse(200, data, 'Courses fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async createCourse(req, res, next) {
    try {
      const data = await AcademicService.createCourse(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Course created successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // Branches
  static async getBranches(req, res, next) {
    try {
      const data = await AcademicService.getBranches(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Branches fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async getBranchById(req, res, next) {
    try {
      const data = await AcademicService.getBranchById(req.params.id);
      return res.status(200).json(new ApiResponse(200, data, 'Branch details retrieved.'));
    } catch (err) {
      next(err);
    }
  }

  static async createBranch(req, res, next) {
    try {
      const data = await AcademicService.createBranch(req.body, req.user?.userId || req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Branch created successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateBranch(req, res, next) {
    try {
      const data = await AcademicService.updateBranch(req.params.id, req.body, req.user?.userId || req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Branch updated successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // Study Years & Sections
  static async getStudyYears(req, res, next) {
    try {
      const data = await AcademicService.getStudyYears();
      return res.status(200).json(new ApiResponse(200, data, 'Study years retrieved.'));
    } catch (err) {
      next(err);
    }
  }

  static async createStudyYear(req, res, next) {
    try {
      const data = await AcademicService.createStudyYear(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Study year created.'));
    } catch (err) {
      next(err);
    }
  }

  static async getSections(req, res, next) {
    try {
      const data = await AcademicService.getSections(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Sections fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async createSection(req, res, next) {
    try {
      const data = await AcademicService.createSection(req.body, req.user?.userId || req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Section created successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateSection(req, res, next) {
    try {
      const data = await AcademicService.updateSection(req.params.id, req.body, req.user?.userId || req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Section updated successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async assignStudentToSection(req, res, next) {
    try {
      const data = await AcademicService.assignStudentToSection(req.params.sectionId, req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Student placed in section successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // Subjects & Curriculums
  static async getSubjectCategories(req, res, next) {
    try {
      const data = await AcademicService.getSubjectCategories();
      return res.status(200).json(new ApiResponse(200, data, 'Subject categories retrieved.'));
    } catch (err) {
      next(err);
    }
  }

  static async getSubjects(req, res, next) {
    try {
      const data = await AcademicService.getSubjects(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Subjects fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async createSubject(req, res, next) {
    try {
      const data = await AcademicService.createSubject(req.body, req.user?.userId || req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Subject created successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateSubject(req, res, next) {
    try {
      const data = await AcademicService.updateSubject(req.params.id, req.body, req.user?.userId || req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Subject updated successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async getCurriculums(req, res, next) {
    try {
      const data = await AcademicService.getCurriculums(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Curriculum structures retrieved.'));
    } catch (err) {
      next(err);
    }
  }

  static async createCurriculum(req, res, next) {
    try {
      const data = await AcademicService.createCurriculumStructure(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Curriculum structure created.'));
    } catch (err) {
      next(err);
    }
  }

  static async assignSubjectToCurriculum(req, res, next) {
    try {
      const data = await AcademicService.assignSubjectToCurriculum(req.params.id, req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Subject added to curriculum.'));
    } catch (err) {
      next(err);
    }
  }

  // Allocations & Responsibilities
  static async getSubjectClassAssignments(req, res, next) {
    try {
      const data = await AcademicService.getSubjectClassAssignments(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Class subject allocations retrieved.'));
    } catch (err) {
      next(err);
    }
  }

  static async assignSubjectToSection(req, res, next) {
    try {
      const data = await AcademicService.assignSubjectToSection(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Subject allocated to class section.'));
    } catch (err) {
      next(err);
    }
  }

  static async assignFacultyResponsibility(req, res, next) {
    try {
      const data = await AcademicService.assignFacultyResponsibility(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Faculty responsibility assigned.'));
    } catch (err) {
      next(err);
    }
  }

  // Classrooms
  static async getClassrooms(req, res, next) {
    try {
      const data = await AcademicService.getClassrooms();
      return res.status(200).json(new ApiResponse(200, data, 'Classrooms fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async createClassroom(req, res, next) {
    try {
      const data = await AcademicService.createClassroom(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Classroom created successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // Visual Explorer & Reports
  static async getHierarchyTree(req, res, next) {
    try {
      const data = await AcademicService.getHierarchyTree();
      return res.status(200).json(new ApiResponse(200, data, 'Hierarchical academic tree retrieved.'));
    } catch (err) {
      next(err);
    }
  }

  static async getAcademicOverviewReport(req, res, next) {
    try {
      const data = await AcademicService.getAcademicOverviewReport();
      return res.status(200).json(new ApiResponse(200, data, 'Academic overview report generated.'));
    } catch (err) {
      next(err);
    }
  }

  static async getAuditLogs(req, res, next) {
    try {
      const data = await AcademicService.getAuditLogs();
      return res.status(200).json(new ApiResponse(200, data, 'Academic audit logs retrieved.'));
    } catch (err) {
      next(err);
    }
  }
}
