/**
 * Student, Parent & Guardian Information Controller
 * Module 07: Centralized Student Profiles, Lifecycle, Transfers, Documents & Verification
 */

import { StudentService } from '../services/student.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';

export class StudentController {
  static async getStudents(req, res, next) {
    try {
      const result = await StudentService.getStudents(req.query);
      return res.status(200).json(
        new ApiResponse(200, result, 'Student directory fetched successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async getStudentById(req, res, next) {
    try {
      const student = await StudentService.getStudentById(req.params.studentId);
      if (!student) {
        return res.status(404).json(new ApiResponse(404, null, 'Student not found.'));
      }
      return res.status(200).json(
        new ApiResponse(200, student, 'Student details retrieved successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async getStudentFullProfile(req, res, next) {
    try {
      const profile = await StudentService.getStudentFullProfile(req.params.studentId);
      return res.status(200).json(
        new ApiResponse(200, profile, 'Full 14-section student profile retrieved.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async createStudent(req, res, next) {
    try {
      const student = await StudentService.createStudent(req.body, req.user?.id);
      return res.status(201).json(
        new ApiResponse(201, student, 'Student profile created and enrolled successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async updateStudent(req, res, next) {
    try {
      const student = await StudentService.updateStudent(req.params.studentId, req.body, req.user?.id);
      return res.status(200).json(
        new ApiResponse(200, student, 'Student profile updated successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async updateStudentStatus(req, res, next) {
    try {
      const result = await StudentService.updateStudentStatus(req.params.studentId, req.body, req.user?.id);
      return res.status(200).json(
        new ApiResponse(200, result, `Student status updated to '${result.new_status}'.`)
      );
    } catch (err) {
      next(err);
    }
  }

  static async getStudentStatusHistory(req, res, next) {
    try {
      const history = await StudentService.getStudentStatusHistory(req.params.studentId);
      return res.status(200).json(
        new ApiResponse(200, history, 'Student status history retrieved.')
      );
    } catch (err) {
      next(err);
    }
  }

  // --- Guardians & Parents ---

  static async getGuardians(req, res, next) {
    try {
      const result = await StudentService.getGuardians(req.query);
      return res.status(200).json(
        new ApiResponse(200, result, 'Guardians retrieved successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async getGuardianById(req, res, next) {
    try {
      const guardian = await StudentService.getGuardianById(req.params.guardianId);
      return res.status(200).json(
        new ApiResponse(200, guardian, 'Guardian profile retrieved.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async createGuardian(req, res, next) {
    try {
      const guardian = await StudentService.createGuardian(req.body, req.user?.id);
      return res.status(201).json(
        new ApiResponse(201, guardian, 'Parent profile created successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async linkParentToStudent(req, res, next) {
    try {
      const link = await StudentService.linkParentToStudent(req.params.studentId, req.body, req.user?.id);
      return res.status(201).json(
        new ApiResponse(201, link, 'Parent successfully linked to student.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async verifyParentRelationship(req, res, next) {
    try {
      const result = await StudentService.verifyParentRelationship(req.params.relationshipId, req.body, req.user?.id);
      return res.status(200).json(
        new ApiResponse(200, result, `Parent relationship marked as '${result.verification_status}'.`)
      );
    } catch (err) {
      next(err);
    }
  }

  // --- Transfers ---

  static async submitTransferRequest(req, res, next) {
    try {
      const request = await StudentService.submitTransferRequest(req.params.studentId, req.body, req.user?.id);
      return res.status(201).json(
        new ApiResponse(201, request, 'Transfer request submitted successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async getTransferRequests(req, res, next) {
    try {
      const requests = await StudentService.getTransferRequests(req.query);
      return res.status(200).json(
        new ApiResponse(200, requests, 'Transfer requests retrieved.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async reviewTransferRequest(req, res, next) {
    try {
      const result = await StudentService.reviewTransferRequest(req.params.requestId, req.body, req.user?.id);
      return res.status(200).json(
        new ApiResponse(200, result, `Transfer request has been ${result.status}.`)
      );
    } catch (err) {
      next(err);
    }
  }

  // --- Year Progression ---

  static async previewProgression(req, res, next) {
    try {
      const preview = await StudentService.previewProgression(req.body);
      return res.status(200).json(
        new ApiResponse(200, preview, 'Year progression preview generated.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async executeProgression(req, res, next) {
    try {
      const outcome = await StudentService.executeProgression(req.body, req.user?.id);
      return res.status(200).json(
        new ApiResponse(200, outcome, 'Year progression executed successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  // --- Documents ---

  static async uploadDocument(req, res, next) {
    try {
      const doc = await StudentService.uploadDocument(req.params.studentId, req.body, req.user?.id);
      return res.status(201).json(
        new ApiResponse(201, doc, 'Document uploaded successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async getStudentDocuments(req, res, next) {
    try {
      const docs = await StudentService.getStudentDocuments(req.params.studentId, req.user?.role || 'admin');
      return res.status(200).json(
        new ApiResponse(200, docs, 'Documents retrieved successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async verifyDocument(req, res, next) {
    try {
      const doc = await StudentService.verifyDocument(req.params.documentId, req.body, req.user?.id);
      return res.status(200).json(
        new ApiResponse(200, doc, `Document marked as '${doc.verification_status}'.`)
      );
    } catch (err) {
      next(err);
    }
  }

  // --- Self-Service Corrections ---

  static async submitCorrectionRequest(req, res, next) {
    try {
      const reqRecord = await StudentService.submitCorrectionRequest(req.params.studentId, req.body, req.user);
      return res.status(201).json(
        new ApiResponse(201, reqRecord, 'Profile correction request submitted for review.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async getCorrectionRequests(req, res, next) {
    try {
      const requests = await StudentService.getCorrectionRequests(req.query);
      return res.status(200).json(
        new ApiResponse(200, requests, 'Correction requests retrieved.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async reviewCorrectionRequest(req, res, next) {
    try {
      const result = await StudentService.reviewCorrectionRequest(req.params.requestId, req.body, req.user?.id);
      return res.status(200).json(
        new ApiResponse(200, result, `Correction request has been ${result.status}.`)
      );
    } catch (err) {
      next(err);
    }
  }

  // --- ID Cards & Certificates ---

  static async generateIdCard(req, res, next) {
    try {
      const card = await StudentService.generateIdCard(req.params.studentId, req.body, req.user?.id);
      return res.status(201).json(
        new ApiResponse(201, card, 'Student identity card generated successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async updateIdCardStatus(req, res, next) {
    try {
      const card = await StudentService.updateIdCardStatus(req.params.cardId, req.body, req.user?.id);
      return res.status(200).json(
        new ApiResponse(200, card, `ID card status updated to '${card.status}'.`)
      );
    } catch (err) {
      next(err);
    }
  }

  static async verifyIdCardQr(req, res, next) {
    try {
      const result = await StudentService.verifyIdCardQr(req.params.token);
      return res.status(200).json(
        new ApiResponse(200, result, 'ID Card verification result.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async issueCertificate(req, res, next) {
    try {
      const cert = await StudentService.issueCertificate(req.params.studentId, req.body, req.user?.id);
      return res.status(201).json(
        new ApiResponse(201, cert, 'Official student certificate issued.')
      );
    } catch (err) {
      next(err);
    }
  }

  // --- Account Access & Bulk Operations ---

  static async updatePortalAccess(req, res, next) {
    try {
      const account = await StudentService.updatePortalAccess(req.params.studentId, req.body, req.user?.id);
      return res.status(200).json(
        new ApiResponse(200, account, `Portal access updated to '${account.portal_access_status}'.`)
      );
    } catch (err) {
      next(err);
    }
  }

  static async previewBulkImport(req, res, next) {
    try {
      const preview = await StudentService.previewBulkImport(req.body.rows);
      return res.status(200).json(
        new ApiResponse(200, preview, 'Bulk import dry run preview completed.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async executeBulkImport(req, res, next) {
    try {
      const outcome = await StudentService.executeBulkImport(req.body, req.user?.id);
      return res.status(201).json(
        new ApiResponse(201, outcome, 'Bulk student import execution finished.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async executeBulkUpdate(req, res, next) {
    try {
      const outcome = await StudentService.executeBulkUpdate(req.body, req.user?.id);
      return res.status(200).json(
        new ApiResponse(200, outcome, 'Bulk student update completed successfully.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async getStudentReports(req, res, next) {
    try {
      const reports = await StudentService.getStudentReports();
      return res.status(200).json(
        new ApiResponse(200, reports, 'Student demographic & institutional reports retrieved.')
      );
    } catch (err) {
      next(err);
    }
  }

  static async getAuditLogs(req, res, next) {
    try {
      const logs = await StudentService.getAuditLogs(req.query);
      return res.status(200).json(
        new ApiResponse(200, logs, 'Student audit logs retrieved.')
      );
    } catch (err) {
      next(err);
    }
  }
}
