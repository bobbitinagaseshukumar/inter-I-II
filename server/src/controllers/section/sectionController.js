import { ApiResponse } from '../../utils/apiResponse.js';
import { SectionMasterService } from '../../services/section/sectionMaster.service.js';
import { SectionAllocationService } from '../../services/section/sectionAllocation.service.js';
import { SectionResourcesService } from '../../services/section/sectionResources.service.js';

const getActor = (req) => ({
  id: req.user?.id || null,
  name: req.user?.name || req.user?.username || req.user?.email || 'Chairman',
  email: req.user?.email || null,
  role: req.user?.role || 'chairman',
});

export const SectionController = {
  async getDashboard(req, res, next) {
    try {
      const data = await SectionMasterService.getDashboard({
        academicYearId: req.query.academicYearId,
        branchId: req.query.branchId,
      });
      return ApiResponse.success(res, data, 'Section management dashboard loaded');
    } catch (err) {
      next(err);
    }
  },

  async listSections(req, res, next) {
    try {
      const data = await SectionMasterService.listSections(req.query);
      return ApiResponse.success(res, data, 'Sections retrieved');
    } catch (err) {
      next(err);
    }
  },

  async listArchived(req, res, next) {
    try {
      const data = await SectionMasterService.listArchivedSections();
      return ApiResponse.success(res, data, 'Archived sections retrieved');
    } catch (err) {
      next(err);
    }
  },

  async getReferenceOptions(req, res, next) {
    try {
      const data = await SectionMasterService.getReferenceOptions();
      return ApiResponse.success(res, data, 'Section reference options loaded');
    } catch (err) {
      next(err);
    }
  },

  async createSection(req, res, next) {
    try {
      const sec = await SectionMasterService.createSectionWizard(req.body, getActor(req));
      return ApiResponse.created(res, sec, 'Section created successfully');
    } catch (err) {
      next(err);
    }
  },

  async getSummary(req, res, next) {
    try {
      const data = await SectionMasterService.getSectionSummary(req.params.id);
      return ApiResponse.success(res, data, 'Section summary retrieved');
    } catch (err) {
      next(err);
    }
  },

  async updateSection(req, res, next) {
    try {
      const sec = await SectionMasterService.updateSection(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, sec, 'Section updated successfully');
    } catch (err) {
      next(err);
    }
  },

  async changeLifecycle(statusTarget) {
    return async (req, res, next) => {
      try {
        const data = await SectionMasterService.changeLifecycle(req.params.id, statusTarget, {
          reason: req.body?.reason,
          actor: getActor(req),
        });
        return ApiResponse.success(res, data, `Section ${statusTarget.toLowerCase()} completed`);
      } catch (err) {
        next(err);
      }
    };
  },

  async activateSection(req, res, next) {
    try {
      const data = await SectionMasterService.changeLifecycle(req.params.id, 'ACTIVE', {
        reason: req.body?.reason,
        actor: getActor(req),
      });
      return ApiResponse.success(res, data, 'Section activated');
    } catch (err) {
      next(err);
    }
  },

  async deactivateSection(req, res, next) {
    try {
      const data = await SectionMasterService.changeLifecycle(req.params.id, 'INACTIVE', {
        reason: req.body?.reason,
        actor: getActor(req),
      });
      return ApiResponse.success(res, data, 'Section deactivated safely');
    } catch (err) {
      next(err);
    }
  },

  async archiveSection(req, res, next) {
    try {
      const data = await SectionMasterService.changeLifecycle(req.params.id, 'ARCHIVED', {
        reason: req.body?.reason,
        actor: getActor(req),
      });
      return ApiResponse.success(res, data, 'Section archived with historical records preserved');
    } catch (err) {
      next(err);
    }
  },

  async restoreSection(req, res, next) {
    try {
      const data = await SectionMasterService.changeLifecycle(req.params.id, 'RESTORE', {
        reason: req.body?.reason,
        actor: getActor(req),
      });
      return ApiResponse.success(res, data, 'Section restored');
    } catch (err) {
      next(err);
    }
  },

  async getCapacity(req, res, next) {
    try {
      const data = await SectionMasterService.getSectionCapacity(req.params.id);
      return ApiResponse.success(res, data, 'Section capacity loaded');
    } catch (err) {
      next(err);
    }
  },

  async updateCapacity(req, res, next) {
    try {
      const data = await SectionMasterService.updateCapacity(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Section capacity updated');
    } catch (err) {
      next(err);
    }
  },

  // Allocation & Transfers
  async getSectionStudents(req, res, next) {
    try {
      const data = await SectionAllocationService.getSectionStudents(req.params.id, req.query);
      return ApiResponse.success(res, data, 'Section students retrieved');
    } catch (err) {
      next(err);
    }
  },

  async getUnallocatedStudents(req, res, next) {
    try {
      const data = await SectionAllocationService.getUnallocatedStudents(req.query);
      return ApiResponse.success(res, data, 'Unallocated students retrieved');
    } catch (err) {
      next(err);
    }
  },

  async allocateStudent(req, res, next) {
    try {
      const data = await SectionAllocationService.allocateSingleStudent(req.params.id, req.body, getActor(req));
      return ApiResponse.created(res, data, 'Student allocated to section');
    } catch (err) {
      next(err);
    }
  },

  async bulkAllocateStudents(req, res, next) {
    try {
      const data = await SectionAllocationService.bulkAllocateStudents(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Bulk allocation processed');
    } catch (err) {
      next(err);
    }
  },

  async listTransfers(req, res, next) {
    try {
      const data = await SectionAllocationService.listTransfers(req.query);
      return ApiResponse.success(res, data, 'Student section transfers retrieved');
    } catch (err) {
      next(err);
    }
  },

  async createTransfer(req, res, next) {
    try {
      const data = await SectionAllocationService.createTransfer(req.body, getActor(req));
      return ApiResponse.created(res, data, data.executed ? 'Student transfer completed' : 'Transfer request submitted');
    } catch (err) {
      next(err);
    }
  },

  async approveTransfer(req, res, next) {
    try {
      const data = await SectionAllocationService.approveTransfer(req.params.transferId, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Transfer approved and executed');
    } catch (err) {
      next(err);
    }
  },

  async rejectTransfer(req, res, next) {
    try {
      const data = await SectionAllocationService.rejectTransfer(req.params.transferId, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Transfer rejected');
    } catch (err) {
      next(err);
    }
  },

  // Roll Numbers
  async getRollSettings(req, res, next) {
    try {
      const data = await SectionAllocationService.getRollSettings(req.params.id);
      return ApiResponse.success(res, data, 'Roll number settings loaded');
    } catch (err) {
      next(err);
    }
  },

  async updateRollSettings(req, res, next) {
    try {
      const data = await SectionAllocationService.updateRollSettings(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Roll number settings saved');
    } catch (err) {
      next(err);
    }
  },

  async generateMissingRollNumbers(req, res, next) {
    try {
      const data = await SectionAllocationService.bulkGenerateMissingRollNumbers(req.params.id, getActor(req));
      return ApiResponse.success(res, data, 'Roll numbers generated cleanly');
    } catch (err) {
      next(err);
    }
  },

  async assignManualRollNumber(req, res, next) {
    try {
      const data = await SectionAllocationService.assignManualRollNumber(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Roll number updated');
    } catch (err) {
      next(err);
    }
  },

  // Resources, Classrooms, Teachers, Subjects, Academic Views
  async listTeachers(req, res, next) {
    try {
      const data = await SectionResourcesService.listSectionTeachers(req.params.id || req.query.sectionId, req.query);
      return ApiResponse.success(res, data, 'Section teacher assignments loaded');
    } catch (err) {
      next(err);
    }
  },

  async assignTeacher(req, res, next) {
    try {
      const data = await SectionResourcesService.assignSectionTeacher(req.params.id, req.body, getActor(req));
      return ApiResponse.created(res, data, 'Teacher assigned to section');
    } catch (err) {
      next(err);
    }
  },

  async endTeacher(req, res, next) {
    try {
      const data = await SectionResourcesService.endTeacherAssignment(req.params.assignmentId, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Teacher assignment ended');
    } catch (err) {
      next(err);
    }
  },

  async listSubjects(req, res, next) {
    try {
      const data = await SectionResourcesService.listSectionSubjects(req.params.id || req.query.sectionId, req.query);
      return ApiResponse.success(res, data, 'Section subjects retrieved');
    } catch (err) {
      next(err);
    }
  },

  async assignSubject(req, res, next) {
    try {
      const data = await SectionResourcesService.assignSectionSubject(req.params.id, req.body, getActor(req));
      return ApiResponse.created(res, data, 'Subject assigned to section');
    } catch (err) {
      next(err);
    }
  },

  async updateSubjectAssignment(req, res, next) {
    try {
      const data = await SectionResourcesService.updateOrRemoveSectionSubject(req.params.assignmentId, req.body);
      return ApiResponse.success(res, data, 'Section subject mapping updated');
    } catch (err) {
      next(err);
    }
  },

  async listClassrooms(req, res, next) {
    try {
      const data = await SectionResourcesService.listClassrooms();
      return ApiResponse.success(res, data, 'Classrooms loaded');
    } catch (err) {
      next(err);
    }
  },

  async createClassroom(req, res, next) {
    try {
      const data = await SectionResourcesService.createClassroom(req.body);
      return ApiResponse.created(res, data, 'Classroom created');
    } catch (err) {
      next(err);
    }
  },

  async updateClassroom(req, res, next) {
    try {
      const data = await SectionResourcesService.updateClassroom(req.params.classroomId, req.body);
      return ApiResponse.success(res, data, 'Classroom updated');
    } catch (err) {
      next(err);
    }
  },

  async assignClassroom(req, res, next) {
    try {
      const data = await SectionResourcesService.assignSectionClassroom(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Classroom assigned to section');
    } catch (err) {
      next(err);
    }
  },

  async getTimetable(req, res, next) {
    try {
      const data = await SectionResourcesService.getSectionTimetable(req.params.id);
      return ApiResponse.success(res, data, 'Section timetable loaded');
    } catch (err) {
      next(err);
    }
  },

  async getAttendance(req, res, next) {
    try {
      const data = await SectionResourcesService.getSectionAttendance(req.params.id || req.query.sectionId, req.query);
      return ApiResponse.success(res, data, 'Section attendance loaded');
    } catch (err) {
      next(err);
    }
  },

  async getExaminations(req, res, next) {
    try {
      const data = await SectionResourcesService.getSectionExaminations(req.params.id || req.query.sectionId, req.query);
      return ApiResponse.success(res, data, 'Section examinations loaded');
    } catch (err) {
      next(err);
    }
  },

  async getFees(req, res, next) {
    try {
      const data = await SectionResourcesService.getSectionFees(req.params.id || req.query.sectionId, req.query);
      return ApiResponse.success(res, data, 'Section fee overview loaded');
    } catch (err) {
      next(err);
    }
  },

  async getDocuments(req, res, next) {
    try {
      const data = await SectionResourcesService.getSectionDocuments(req.params.id);
      return ApiResponse.success(res, data, 'Section documents loaded');
    } catch (err) {
      next(err);
    }
  },

  async getAuditLogs(req, res, next) {
    try {
      const data = await SectionResourcesService.getSectionAuditLogs(req.params.id);
      return ApiResponse.success(res, data, 'Section audit logs loaded');
    } catch (err) {
      next(err);
    }
  },

  async compareSections(req, res, next) {
    try {
      const ids = req.query.sectionIds ? String(req.query.sectionIds).split(',').filter(Boolean) : [];
      const data = await SectionResourcesService.compareSections({
        sectionIds: ids,
        branchId: req.query.branchId,
        academicYearId: req.query.academicYearId,
      });
      return ApiResponse.success(res, data, 'Section comparison loaded');
    } catch (err) {
      next(err);
    }
  },

  // Custom fields & settings
  async listCustomFields(req, res, next) {
    try {
      const data = await SectionMasterService.listCustomFields();
      return ApiResponse.success(res, data, 'Section custom fields retrieved');
    } catch (err) {
      next(err);
    }
  },

  async createCustomField(req, res, next) {
    try {
      const data = await SectionMasterService.createCustomField(req.body, getActor(req));
      return ApiResponse.created(res, data, 'Section custom field created');
    } catch (err) {
      next(err);
    }
  },

  async updateCustomField(req, res, next) {
    try {
      const data = await SectionMasterService.updateCustomField(req.params.fieldId, req.body);
      return ApiResponse.success(res, data, 'Section custom field updated');
    } catch (err) {
      next(err);
    }
  },

  async saveCustomValues(req, res, next) {
    try {
      const data = await SectionMasterService.saveCustomFieldValues(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Custom field values saved');
    } catch (err) {
      next(err);
    }
  },

  async getSettings(req, res, next) {
    try {
      const data = await SectionMasterService.getSettings();
      return ApiResponse.success(res, data, 'Section governance settings retrieved');
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      const data = await SectionMasterService.updateSettings(req.body, getActor(req));
      return ApiResponse.success(res, data, 'Section governance settings updated');
    } catch (err) {
      next(err);
    }
  },
};
