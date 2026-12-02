import { FacultyMasterService } from '../../services/faculty/facultyMaster.service.js';
import { FacultyAssignmentsService } from '../../services/faculty/facultyAssignments.service.js';
import { FacultyOperationsService } from '../../services/faculty/facultyOperations.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'faculty',
  name: req.user?.name || req.user?.email || null,
});

export const FacultyV2Controller = {
  async getReferenceOptions(req, res, next) {
    try {
      const data = await FacultyMasterService.getReferenceOptions();
      return ApiResponse.success(res, data, 'Faculty reference metadata loaded');
    } catch (err) {
      next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      const data = await FacultyMasterService.getOverviewDashboard(req.query);
      return ApiResponse.success(res, data, 'Faculty overview loaded');
    } catch (err) {
      next(err);
    }
  },

  async listFaculty(req, res, next) {
    try {
      const data = await FacultyMasterService.listFaculty(req.query);
      return ApiResponse.success(res, data, 'Faculty directory retrieved');
    } catch (err) {
      next(err);
    }
  },

  async registerFaculty(req, res, next) {
    try {
      const data = await FacultyMasterService.registerFaculty(req.body, getActor(req));
      return ApiResponse.created(res, data, `Faculty "${data.employee_code}" registered cleanly`);
    } catch (err) {
      next(err);
    }
  },

  async getProfile(req, res, next) {
    try {
      const data = await FacultyMasterService.getFullProfile(req.params.facultyId, getActor(req));
      return ApiResponse.success(res, data, 'Faculty full profile loaded');
    } catch (err) {
      next(err);
    }
  },

  async updateProfile(req, res, next) {
    try {
      const data = await FacultyMasterService.updateProfile(req.params.facultyId, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Faculty profile updated');
    } catch (err) {
      next(err);
    }
  },

  // Departments
  async listDepartments(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyAssignmentsService.listDepartments(), 'Departments loaded');
    } catch (err) {
      next(err);
    }
  },

  async createDepartment(req, res, next) {
    try {
      return ApiResponse.created(res, await FacultyAssignmentsService.upsertDepartment(null, req.body, getActor(req)), 'Department created');
    } catch (err) {
      next(err);
    }
  },

  async updateDepartment(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyAssignmentsService.upsertDepartment(req.params.id, req.body, getActor(req)), 'Department updated');
    } catch (err) {
      next(err);
    }
  },

  // Branch & Subject & Class Teacher & Workload & Timetable
  async listBranchAssignments(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyAssignmentsService.listBranchAssignments(req.query), 'Branch assignments loaded');
    } catch (err) {
      next(err);
    }
  },

  async assignBranch(req, res, next) {
    try {
      return ApiResponse.created(res, await FacultyAssignmentsService.assignBranch(req.body, getActor(req)), 'Branch assigned to faculty');
    } catch (err) {
      next(err);
    }
  },

  async endBranchAssignment(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyAssignmentsService.endBranchAssignment(req.params.id, req.body.remarks, getActor(req)), 'Branch assignment ended');
    } catch (err) {
      next(err);
    }
  },

  async listSubjectAssignments(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyAssignmentsService.listSubjectAssignments(req.query), 'Subject assignments loaded');
    } catch (err) {
      next(err);
    }
  },

  async assignSubject(req, res, next) {
    try {
      return ApiResponse.created(res, await FacultyAssignmentsService.assignSubject(req.body, getActor(req)), 'Subject assigned cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listClassTeachers(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyAssignmentsService.listClassTeachers(req.query), 'Class teachers loaded');
    } catch (err) {
      next(err);
    }
  },

  async getWorkload(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyAssignmentsService.getWorkloadSummary(req.query), 'Workload metrics computed');
    } catch (err) {
      next(err);
    }
  },

  async getTimetable(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyAssignmentsService.getFacultyTimetable(req.params.facultyId, req.query.academicYearId, getActor(req)), 'Faculty timetable loaded');
    } catch (err) {
      next(err);
    }
  },

  // Attendance, Leaves, Docs, Accounts, Performance, Salary, Custom Fields, Reports
  async listAttendance(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.listAttendance(req.query), 'Faculty attendance loaded');
    } catch (err) {
      next(err);
    }
  },

  async markAttendance(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.markAttendance(req.body, getActor(req)), 'Faculty attendance recorded');
    } catch (err) {
      next(err);
    }
  },

  async listLeaves(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.listLeaves(req.query, getActor(req)), 'Leave requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitLeave(req, res, next) {
    try {
      return ApiResponse.created(res, await FacultyOperationsService.submitLeaveRequest(req.body, getActor(req)), 'Leave request submitted');
    } catch (err) {
      next(err);
    }
  },

  async reviewLeave(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.reviewLeaveRequest(req.params.leaveId, req.body, getActor(req)), 'Leave decision recorded');
    } catch (err) {
      next(err);
    }
  },

  async listDocuments(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.listDocuments(req.query, getActor(req)), 'Documents loaded');
    } catch (err) {
      next(err);
    }
  },

  async uploadDocument(req, res, next) {
    try {
      return ApiResponse.created(res, await FacultyOperationsService.uploadDocument(req.params.facultyId, req.body, getActor(req)), 'Document uploaded privately');
    } catch (err) {
      next(err);
    }
  },

  async verifyDocument(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.verifyDocument(req.params.docId, req.body, getActor(req)), 'Document status updated');
    } catch (err) {
      next(err);
    }
  },

  async downloadDocument(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.getSignedDocumentDownload(req.params.docId, getActor(req)), 'Signed download token generated');
    } catch (err) {
      next(err);
    }
  },

  async manageAccount(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.manageAccount(req.params.facultyId, req.body, getActor(req)), 'Account action executed');
    } catch (err) {
      next(err);
    }
  },

  async listPerformance(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.listPerformance(req.query, getActor(req)), 'Performance reviews loaded');
    } catch (err) {
      next(err);
    }
  },

  async createPerformance(req, res, next) {
    try {
      return ApiResponse.created(res, await FacultyOperationsService.createPerformanceReview(req.body, getActor(req)), 'Performance review saved');
    } catch (err) {
      next(err);
    }
  },

  async getSalaryOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.getSalaryOverview(req.query, getActor(req)), 'Faculty salary integration loaded');
    } catch (err) {
      next(err);
    }
  },

  async upsertSalaryProfile(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.upsertSalaryProfile(req.params.facultyId, req.body, getActor(req)), 'Salary structure updated');
    } catch (err) {
      next(err);
    }
  },

  async recordSalaryPayout(req, res, next) {
    try {
      return ApiResponse.created(res, await FacultyOperationsService.recordSalaryPayout(req.body, getActor(req)), 'Salary disbursement recorded in accounting expenses');
    } catch (err) {
      next(err);
    }
  },

  async listCustomFields(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.listCustomFields(), 'Custom fields loaded');
    } catch (err) {
      next(err);
    }
  },

  async createCustomField(req, res, next) {
    try {
      return ApiResponse.created(res, await FacultyOperationsService.createCustomField(req.body, getActor(req)), 'Custom field created');
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.updateSettings(req.body, getActor(req)), 'Faculty settings saved');
    } catch (err) {
      next(err);
    }
  },

  async listActivity(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.listActivityLogs(req.query), 'Faculty activity logs loaded');
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      return ApiResponse.success(res, await FacultyOperationsService.generateReport(req.query.type, req.query), 'Report generated');
    } catch (err) {
      next(err);
    }
  },
};
