import { ApiResponse } from '../utils/apiResponse.js';
import { AdmissionApprovalService } from '../services/admissionApproval.service.js';
import { FeeGovernanceService } from '../services/feeGovernance.service.js';
import { FacultyStudentRegistrationService } from '../services/facultyStudentRegistration.service.js';
import { PublicationService } from '../services/publication.service.js';

export class AdminControlController {
  // =========================================================================
  // 1. ADMISSIONS APPROVAL & WORKFLOW
  // =========================================================================

  static async listApplications(req, res, next) {
    try {
      const data = await AdmissionApprovalService.listApplications(req.query);
      return ApiResponse.success(res, data, 'Admission applications retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async getApplicationDetails(req, res, next) {
    try {
      const data = await AdmissionApprovalService.getApplicationDetails(req.params.id);
      return ApiResponse.success(res, data, 'Application dossier retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async approveApplication(req, res, next) {
    try {
      const { allocatedBranchId, allocatedSectionId, scholarshipPercentage, notes } = req.body;
      const data = await AdmissionApprovalService.approveApplication({
        applicationId: req.params.id,
        adminUser: req.user,
        allocatedBranchId,
        allocatedSectionId,
        scholarshipPercentage,
        notes,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async rejectApplication(req, res, next) {
    try {
      const { rejectionCategory, reason } = req.body;
      const data = await AdmissionApprovalService.rejectApplication({
        applicationId: req.params.id,
        adminUser: req.user,
        rejectionCategory,
        reason,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async waitlistApplication(req, res, next) {
    try {
      const { branchId, position, validUntil, reason } = req.body;
      const data = await AdmissionApprovalService.waitlistApplication({
        applicationId: req.params.id,
        adminUser: req.user,
        branchId,
        position,
        validUntil,
        reason,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async requestCorrection(req, res, next) {
    try {
      const { instructions, documentId } = req.body;
      const data = await AdmissionApprovalService.requestCorrection({
        applicationId: req.params.id,
        adminUser: req.user,
        instructions,
        documentId,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async verifyDocument(req, res, next) {
    try {
      const { verificationStatus, rejectionReason } = req.body;
      const data = await AdmissionApprovalService.verifyDocument({
        documentId: req.params.docId,
        applicationId: req.params.id,
        adminUser: req.user,
        verificationStatus,
        rejectionReason,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async enrollStudent(req, res, next) {
    try {
      const { branchId, sectionId, yearId } = req.body;
      const data = await AdmissionApprovalService.enrollStudent({
        applicationId: req.params.id,
        adminUser: req.user,
        branchId,
        sectionId,
        yearId,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  // =========================================================================
  // 2. FEE STRUCTURE GOVERNANCE & VERSIONING
  // =========================================================================

  static async listFeeStructures(req, res, next) {
    try {
      const data = await FeeGovernanceService.listFeeStructures();
      return ApiResponse.success(res, data, 'Fee structures retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async getFeeVersionHistory(req, res, next) {
    try {
      const data = await FeeGovernanceService.getVersionHistory(req.params.id);
      return ApiResponse.success(res, data, 'Fee structure version history');
    } catch (err) {
      next(err);
    }
  }

  static async createFeeVersion(req, res, next) {
    try {
      const { title, items, changeSummary, effectiveFrom } = req.body;
      const data = await FeeGovernanceService.createNewVersion({
        feeStructureId: req.params.id,
        title,
        items,
        changeSummary,
        effectiveFrom,
        adminUser: req.user,
      });
      return ApiResponse.created(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async approveFeeVersion(req, res, next) {
    try {
      const { comments } = req.body;
      const data = await FeeGovernanceService.approveFeeVersion({
        versionId: req.params.versionId,
        adminUser: req.user,
        comments,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async publishFeeVersion(req, res, next) {
    try {
      const data = await FeeGovernanceService.publishFeeVersion({
        versionId: req.params.versionId,
        adminUser: req.user,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  // =========================================================================
  // 3. FACULTY & STUDENT REGISTRATIONS & ACADEMIC HIERARCHY
  // =========================================================================

  static async listFacultyRequests(req, res, next) {
    try {
      const data = await FacultyStudentRegistrationService.listFacultyRequests(req.query);
      return ApiResponse.success(res, data, 'Faculty registration requests');
    } catch (err) {
      next(err);
    }
  }

  static async submitFacultyRequest(req, res, next) {
    try {
      const data = await FacultyStudentRegistrationService.submitFacultyRequest(req.body);
      return ApiResponse.created(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async approveFacultyRequest(req, res, next) {
    try {
      const { employeeId, assignedSubjects } = req.body;
      const data = await FacultyStudentRegistrationService.approveFacultyRequest({
        requestId: req.params.id,
        adminUser: req.user,
        employeeId,
        assignedSubjects,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async rejectFacultyRequest(req, res, next) {
    try {
      const { reason } = req.body;
      const data = await FacultyStudentRegistrationService.rejectFacultyRequest({
        requestId: req.params.id,
        adminUser: req.user,
        reason,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async listStudentRequests(req, res, next) {
    try {
      const data = await FacultyStudentRegistrationService.listStudentRequests(req.query);
      return ApiResponse.success(res, data, 'Student registration requests');
    } catch (err) {
      next(err);
    }
  }

  static async submitStudentRequest(req, res, next) {
    try {
      const data = await FacultyStudentRegistrationService.submitStudentRequest(req.body);
      return ApiResponse.created(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async approveStudentRequest(req, res, next) {
    try {
      const { admissionNumber, sectionId } = req.body;
      const data = await FacultyStudentRegistrationService.approveStudentRequest({
        requestId: req.params.id,
        adminUser: req.user,
        admissionNumber,
        sectionId,
      });
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async getAcademicHierarchy(req, res, next) {
    try {
      const data = await FacultyStudentRegistrationService.getAcademicHierarchy();
      return ApiResponse.success(res, data, 'Academic hierarchy retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async checkImpactAnalysis(req, res, next) {
    try {
      const data = await FacultyStudentRegistrationService.checkImpactAnalysis(req.query);
      return ApiResponse.success(res, data, 'Impact analysis completed');
    } catch (err) {
      next(err);
    }
  }

  // =========================================================================
  // 4. PUBLICATIONS & HOMEPAGE SECTIONS HUB
  // =========================================================================

  static async listPublications(req, res, next) {
    try {
      const data = await PublicationService.listPublications(req.query);
      return ApiResponse.success(res, data, 'College publications retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async getPublication(req, res, next) {
    try {
      const data = await PublicationService.getPublicationByIdOrSlug(req.params.id);
      return ApiResponse.success(res, data, 'Publication details retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async createPublication(req, res, next) {
    try {
      const data = await PublicationService.createPublication(req.body, req.user);
      return ApiResponse.created(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async updatePublication(req, res, next) {
    try {
      const data = await PublicationService.updatePublication(req.params.id, req.body, req.user);
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async togglePublishStatus(req, res, next) {
    try {
      const { status } = req.body;
      const data = await PublicationService.togglePublishStatus(req.params.id, status, req.user);
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async deletePublication(req, res, next) {
    try {
      const data = await PublicationService.deletePublication(req.params.id, req.user);
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }

  static async getHomepageSections(req, res, next) {
    try {
      const data = await PublicationService.getHomepageSections();
      return ApiResponse.success(res, data, 'Homepage sections retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async updateHomepageSection(req, res, next) {
    try {
      const data = await PublicationService.updateHomepageSection(req.params.key, req.body, req.user);
      return ApiResponse.success(res, data, data.message);
    } catch (err) {
      next(err);
    }
  }
}
