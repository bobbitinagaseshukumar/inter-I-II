import { HREmployeesRecruitService } from '../../services/hr/hrEmployeesRecruit.service.js';
import { HRPayrollLifecycleService } from '../../services/hr/hrPayrollLifecycle.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class HrV2Controller {
  static async getReferenceOptions(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.getReferenceOptions(), 'HR reference metadata loaded.'));
    } catch (e) { next(e); }
  }

  static async getOverview(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.getOverview(req.user, req.query), 'HR dashboard overview loaded.'));
    } catch (e) { next(e); }
  }

  static async getMyOverview(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.getMyHrOverview(req.user), 'Self-service HR portal loaded.'));
    } catch (e) { next(e); }
  }

  static async saveCategory(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.saveCategory(req.body, req.user), 'Employee category saved.'));
    } catch (e) { next(e); }
  }

  static async saveDesignation(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.saveDesignation(req.body, req.user), 'Designation saved.'));
    } catch (e) { next(e); }
  }

  static async saveDepartment(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.saveDepartment(req.body, req.user), 'Department saved.'));
    } catch (e) { next(e); }
  }

  static async listEmployees(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.listEmployees(req.query, req.user), 'Employee directory loaded.'));
    } catch (e) { next(e); }
  }

  static async createEmployee(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.createEmployee(req.body, req.user), 'Employee registered cleanly.'));
    } catch (e) { next(e); }
  }

  static async getEmployeeProfile(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.getEmployeeFullProfile(req.params.empId, req.user), 'Employee 360 profile loaded.'));
    } catch (e) { next(e); }
  }

  static async assignDepartment(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.assignDepartmentOrBranch('department', req.body, req.user), 'Department assignment saved cleanly.'));
    } catch (e) { next(e); }
  }

  static async assignBranch(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.assignDepartmentOrBranch('branch', req.body, req.user), 'Branch assignment saved cleanly.'));
    } catch (e) { next(e); }
  }

  static async addQualExpDoc(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.addQualExpOrDoc(req.body, req.user), 'Employee record saved.'));
    } catch (e) { next(e); }
  }

  static async verifyDocument(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.verifyDocument(req.params.docId, req.body, req.user), 'Document verification saved.'));
    } catch (e) { next(e); }
  }

  static async changeStatus(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.changeStatus(req.params.empId, req.body, req.user), 'Employee status updated with audit log.'));
    } catch (e) { next(e); }
  }

  static async manageAccount(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.manageEmployeeAccount(req.params.empId, req.body, req.user), 'Employee login account updated cleanly.'));
    } catch (e) { next(e); }
  }

  static async listRecruitment(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.listRecruitmentOverview(), 'Recruitment overview loaded.'));
    } catch (e) { next(e); }
  }

  static async submitRecruitmentRequest(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.submitRecruitmentRequest(req.body, req.user), 'Recruitment request submitted.'));
    } catch (e) { next(e); }
  }

  static async decideRecruitmentRequest(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.decideRecruitmentRequest(req.params.id, req.body, req.user), 'Recruitment request updated.'));
    } catch (e) { next(e); }
  }

  static async saveVacancy(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.saveVacancy(req.body, req.user), 'Job vacancy saved.'));
    } catch (e) { next(e); }
  }

  static async submitJobApplication(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.submitJobApplication(req.body, req.user), 'Job application submitted.'));
    } catch (e) { next(e); }
  }

  static async screenApplication(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.screenApplication(req.params.appId, req.body, req.user), 'Candidate screening updated.'));
    } catch (e) { next(e); }
  }

  static async scheduleInterview(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.scheduleInterview(req.body, req.user), 'Interview scheduled cleanly.'));
    } catch (e) { next(e); }
  }

  static async submitInterviewFeedback(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.submitInterviewFeedback(req.params.intId, req.body, req.user), 'Interview feedback recorded.'));
    } catch (e) { next(e); }
  }

  static async createSelectionApproval(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HREmployeesRecruitService.createSelectionApproval(req.body), 'Candidate selection forwarded for approval.'));
    } catch (e) { next(e); }
  }

  static async decideSelectionApproval(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HREmployeesRecruitService.decideSelectionApproval(req.params.selId, req.body.status, req.user), 'Selection decision processed.'));
    } catch (e) { next(e); }
  }

  static async listOnboardingAndContracts(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.listOnboardingAndContracts(), 'Onboarding & contracts loaded.'));
    } catch (e) { next(e); }
  }

  static async updateOnboarding(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.updateOnboarding(req.params.empId, req.body, req.user), 'Onboarding checklist updated.'));
    } catch (e) { next(e); }
  }

  static async saveContract(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.saveContract(req.body, req.user), 'Employment contract saved.'));
    } catch (e) { next(e); }
  }

  static async listTransfersPromotions(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.listTransfersAndPromotions(), 'Transfers & promotions loaded.'));
    } catch (e) { next(e); }
  }

  static async createTransfer(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.createTransfer(req.body, req.user), 'Transfer request submitted.'));
    } catch (e) { next(e); }
  }

  static async decideTransfer(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.decideTransfer(req.params.id, req.body.status, req.user), 'Transfer processed cleanly.'));
    } catch (e) { next(e); }
  }

  static async createPromotion(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.createPromotion(req.body), 'Promotion request logged.'));
    } catch (e) { next(e); }
  }

  static async decidePromotion(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.decidePromotion(req.params.id, req.body.status, req.user), 'Promotion processed.'));
    } catch (e) { next(e); }
  }

  static async listSalaryAndPayroll(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.listSalaryAndPayroll(req.user), 'Salary & payroll records loaded.'));
    } catch (e) { next(e); }
  }

  static async createSalaryVersion(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.createSalaryVersion(req.body, req.user), 'Salary structure version saved.'));
    } catch (e) { next(e); }
  }

  static async requestSalaryRevision(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.requestSalaryRevision(req.body, req.user), 'Salary revision submitted.'));
    } catch (e) { next(e); }
  }

  static async decideSalaryRevision(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.decideSalaryRevision(req.params.revId, req.body.status, req.user), 'Salary revision decided cleanly.'));
    } catch (e) { next(e); }
  }

  static async preparePayrollRun(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.preparePayrollRun(req.body, req.user), 'Payroll draft batch created cleanly.'));
    } catch (e) { next(e); }
  }

  static async processPayrollRun(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.processPayrollRun(req.params.runId, req.body, req.user), 'Payroll run updated cleanly.'));
    } catch (e) { next(e); }
  }

  static async listOpsAndCompliance(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.listOpsAndCompliance(req.user), 'HR performance, grievance & exit records loaded.'));
    } catch (e) { next(e); }
  }

  static async savePerformance(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.savePerformanceReview(req.body, req.user), 'Performance review recorded.'));
    } catch (e) { next(e); }
  }

  static async createTraining(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.createTrainingProgram(req.body, req.user), 'Training program saved.'));
    } catch (e) { next(e); }
  }

  static async submitGrievance(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.submitGrievance(req.body, req.user), 'Confidential grievance lodged.'));
    } catch (e) { next(e); }
  }

  static async createDiscipline(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.createDisciplineCase(req.body, req.user), 'Disciplinary case logged.'));
    } catch (e) { next(e); }
  }

  static async enrollBenefit(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.enrollBenefit(req.body, req.user), 'Benefit enrollment saved.'));
    } catch (e) { next(e); }
  }

  static async submitExit(req, res, next) {
    try {
      return res.status(201).json(new ApiResponse(201, await HRPayrollLifecycleService.submitExitRequest(req.body, req.user), 'Exit request submitted.'));
    } catch (e) { next(e); }
  }

  static async decideExit(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.decideExitRequest(req.params.refId, req.body, req.user), 'Exit workflow updated.'));
    } catch (e) { next(e); }
  }

  static async updateClearance(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.updateClearanceItem(req.params.clrId, req.body, req.user), 'Exit clearance item updated.'));
    } catch (e) { next(e); }
  }

  static async getWorkload(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.getWorkloadSummary(), 'Employee workload summary loaded.'));
    } catch (e) { next(e); }
  }

  static async updateSettings(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.updateSettings(req.body, req.user), 'HR governance settings updated.'));
    } catch (e) { next(e); }
  }

  static async listActivity(req, res, next) {
    try {
      return res.status(200).json(new ApiResponse(200, await HRPayrollLifecycleService.listActivityLogs(), 'HR activity logs fetched.'));
    } catch (e) { next(e); }
  }
}
