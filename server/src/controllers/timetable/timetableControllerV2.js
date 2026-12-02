import { TimetableMasterService } from '../../services/timetable/timetableMaster.service.js';
import { TimetableSchedulerService } from '../../services/timetable/timetableScheduler.service.js';
import { TimetableWorkflowService } from '../../services/timetable/timetableWorkflow.service.js';
import { query } from '../../database/index.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'student',
});

export const TimetableV2Controller = {
  async getReferenceOptions(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.getReferenceOptions(), 'Timetable references loaded');
    } catch (err) {
      next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.getOverviewDashboard(req.query), 'Timetable overview loaded');
    } catch (err) {
      next(err);
    }
  },

  async listConfigs(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT tc.*, ay.name AS academic_year_name, b.code AS branch_code, b.name AS branch_name, s.code AS section_code, s.name AS section_name
           FROM timetable_configs tc
           LEFT JOIN academic_years ay ON ay.id = tc.academic_year_id
           LEFT JOIN branches b ON b.id = tc.branch_id
           LEFT JOIN sections s ON s.id = tc.section_id
           WHERE COALESCE(tc.is_archived, FALSE) = FALSE
             AND ($1::int IS NULL OR tc.academic_year_id = $1)
             AND ($2::int IS NULL OR tc.branch_id = $2)
           ORDER BY tc.updated_at DESC`,
          [req.query.academicYearId ? Number(req.query.academicYearId) : null, req.query.branchId ? Number(req.query.branchId) : null]
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Timetable configurations loaded');
    } catch (err) {
      next(err);
    }
  },

  async createConfig(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableMasterService.createConfig(req.body, getActor(req)), 'Timetable configuration created');
    } catch (err) {
      next(err);
    }
  },

  async listPeriods(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.listPeriods(req.query), 'Periods loaded');
    } catch (err) {
      next(err);
    }
  },

  async createPeriod(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableMasterService.upsertPeriod(null, req.body, getActor(req)), 'Period saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async updatePeriod(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.upsertPeriod(req.params.id, req.body, getActor(req)), 'Period updated cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listCalendar(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.listWorkingCalendar(req.query), 'Working days & holidays loaded');
    } catch (err) {
      next(err);
    }
  },

  async createHoliday(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableMasterService.createHolidayEvent(req.body, getActor(req)), 'Calendar event published');
    } catch (err) {
      next(err);
    }
  },

  async listClassrooms(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.listClassrooms(req.query), 'Classrooms loaded');
    } catch (err) {
      next(err);
    }
  },

  async createClassroom(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableMasterService.upsertClassroom(null, req.body, getActor(req)), 'Classroom created');
    } catch (err) {
      next(err);
    }
  },

  async updateClassroom(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.upsertClassroom(req.params.id, req.body, getActor(req)), 'Classroom updated');
    } catch (err) {
      next(err);
    }
  },

  async listRoomAllocations(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.listRoomAllocations(req.query), 'Room allocations loaded');
    } catch (err) {
      next(err);
    }
  },

  async allocateRoom(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableMasterService.allocateRoom(req.body, getActor(req)), 'Room allocated without conflict');
    } catch (err) {
      next(err);
    }
  },

  async listSubjectRequirements(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT tsr.*, sub.code AS subject_code, sub.name AS subject_name,
                  TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                  s.code AS section_code, b.code AS branch_code
           FROM timetable_subject_requirements tsr
           JOIN subjects sub ON sub.id = tsr.subject_id
           LEFT JOIN faculty_profiles fp ON fp.id = tsr.faculty_id
           LEFT JOIN sections s ON s.id = tsr.section_id
           LEFT JOIN branches b ON b.id = tsr.branch_id
           WHERE ($1::int IS NULL OR tsr.academic_year_id = $1)
             AND ($2::int IS NULL OR tsr.section_id = $2)
           ORDER BY sub.name ASC`,
          [req.query.academicYearId ? Number(req.query.academicYearId) : null, req.query.sectionId ? Number(req.query.sectionId) : null]
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Subject requirements loaded');
    } catch (err) {
      next(err);
    }
  },

  async upsertSubjectRequirement(req, res, next) {
    try {
      const p = req.body;
      const exist = await query(
        'SELECT id FROM timetable_subject_requirements WHERE academic_year_id = $1 AND section_id = $2 AND subject_id = $3 LIMIT 1',
        [p.academicYearId, p.sectionId, p.subjectId]
      );
      let row;
      if (exist.rows.length) {
        row = (
          await query(
            `UPDATE timetable_subject_requirements
             SET faculty_id = $2, weekly_period_count = $3, max_periods_per_day = $4,
                 requires_consecutive_periods = $5, practical_required = $6, lab_id = $7, classroom_id = $8, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 RETURNING *`,
            [exist.rows[0].id, p.facultyId, p.weeklyPeriodCount, p.maxPeriodsPerDay, p.requiresConsecutivePeriods, p.practicalRequired, p.labId || null, p.classroomId || null]
          )
        ).rows[0];
      } else {
        row = (
          await query(
            `INSERT INTO timetable_subject_requirements (
               academic_year_id, branch_id, year_id, section_id, subject_id, faculty_id,
               weekly_period_count, max_periods_per_day, requires_consecutive_periods, practical_required, lab_id, classroom_id
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
            [p.academicYearId, p.branchId, p.yearId || null, p.sectionId, p.subjectId, p.facultyId, p.weeklyPeriodCount, p.maxPeriodsPerDay, p.requiresConsecutivePeriods, p.practicalRequired, p.labId || null, p.classroomId || null]
          )
        ).rows[0];
      }
      return ApiResponse.created(res, row, 'Subject period requirement saved');
    } catch (err) {
      next(err);
    }
  },

  async listEntries(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.queryScheduleEntries(req.query), 'Schedule entries loaded');
    } catch (err) {
      next(err);
    }
  },

  async assignSlot(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableWorkflowService.assignSlot(req.body, getActor(req)), 'Period assigned cleanly');
    } catch (err) {
      next(err);
    }
  },

  async removeSlot(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.removeSlot(req.params.entryId, req.body?.reason, getActor(req)), 'Slot cleared');
    } catch (err) {
      next(err);
    }
  },

  async generateSchedule(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableSchedulerService.generateSuggestedTimetable(req.body, getActor(req)), 'Constraint scheduler executed');
    } catch (err) {
      next(err);
    }
  },

  async detectConflicts(req, res, next) {
    try {
      const data = await TimetableSchedulerService.detectAndPersistConflicts(req.query);
      return ApiResponse.success(res, data, 'Conflict detection completed');
    } catch (err) {
      next(err);
    }
  },

  async getPortalSchedule(req, res, next) {
    try {
      const actor = getActor(req);
      if (String(actor.role).toLowerCase() === 'faculty' || req.query.portal === 'faculty') {
        return ApiResponse.success(res, await TimetableWorkflowService.getFacultyPortalSchedule(actor, req.query), 'Faculty timetable loaded');
      }
      return ApiResponse.success(res, await TimetableWorkflowService.getStudentOrParentSchedule(actor, req.query), 'Published timetable loaded');
    } catch (err) {
      next(err);
    }
  },

  async getSubstitutionCandidates(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.getSubstitutionCandidates(req.query), 'Substitution availability loaded');
    } catch (err) {
      next(err);
    }
  },

  async createSubstitution(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableWorkflowService.createSubstitution(req.body, getActor(req)), 'Faculty substitution saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listSubstitutions(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT ts.*, TRIM(CONCAT(ofp.first_name,' ',ofp.last_name)) AS original_faculty_name,
                  TRIM(CONCAT(sfp.first_name,' ',sfp.last_name)) AS substitute_faculty_name,
                  s.code AS section_code, sub.name AS subject_name, tp.period_name, tp.period_number
           FROM timetable_substitutions ts
           JOIN timetable_schedule_entries tse ON tse.id = ts.schedule_entry_id
           LEFT JOIN faculty_profiles ofp ON ofp.id = ts.original_faculty_id
           LEFT JOIN faculty_profiles sfp ON sfp.id = ts.substitute_faculty_id
           LEFT JOIN sections s ON s.id = tse.section_id
           LEFT JOIN subjects sub ON sub.id = tse.subject_id
           LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
           ORDER BY ts.effective_date DESC, ts.created_at DESC LIMIT 120`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Substitutions loaded');
    } catch (err) {
      next(err);
    }
  },

  async listTemplates(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.listTemplates(), 'Templates loaded');
    } catch (err) {
      next(err);
    }
  },

  async createTemplate(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableWorkflowService.createTemplate(req.body, getActor(req)), 'Template saved');
    } catch (err) {
      next(err);
    }
  },

  async applyTemplate(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.applyTemplate(req.params.templateId, req.body, getActor(req)), 'Template applied cleanly');
    } catch (err) {
      next(err);
    }
  },

  async transitionWorkflow(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.transitionWorkflow(req.params.configId, req.body, getActor(req)), 'Timetable status updated');
    } catch (err) {
      next(err);
    }
  },

  async getHistory(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.getHistoryAndApprovals(req.query), 'Version history loaded');
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.generateReport(req.query.type, req.query), 'Report generated');
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.updateSettings(req.body, getActor(req)), 'Timetable settings updated');
    } catch (err) {
      next(err);
    }
  },

  async saveWorkingSettings(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.saveWorkingSettings(req.body, getActor(req)), 'Working days and timing rules saved');
    } catch (err) {
      next(err);
    }
  },

  async listLabs(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.listLabs(req.query), 'Laboratories loaded');
    } catch (err) {
      next(err);
    }
  },

  async upsertLab(req, res, next) {
    try {
      const saved = await TimetableMasterService.upsertLab(req.params.id || null, req.body, getActor(req));
      return req.params.id ? ApiResponse.success(res, saved, 'Laboratory updated') : ApiResponse.created(res, saved, 'Laboratory created');
    } catch (err) {
      next(err);
    }
  },

  async listFacultyAvailability(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.listFacultyAvailability(req.query), 'Faculty availability rules loaded');
    } catch (err) {
      next(err);
    }
  },

  async saveFacultyAvailability(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableMasterService.saveFacultyAvailability(req.body, getActor(req)), 'Faculty availability saved');
    } catch (err) {
      next(err);
    }
  },

  async deleteFacultyAvailability(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.deleteFacultyAvailability(req.params.id), 'Faculty availability rule removed');
    } catch (err) {
      next(err);
    }
  },

  async listRoomAvailability(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.listRoomAvailability(req.query), 'Room availability rules loaded');
    } catch (err) {
      next(err);
    }
  },

  async saveRoomAvailability(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableMasterService.saveRoomAvailability(req.body, getActor(req)), 'Room availability saved');
    } catch (err) {
      next(err);
    }
  },

  async deleteRoomAvailability(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableMasterService.deleteRoomAvailability(req.params.id), 'Room availability rule removed');
    } catch (err) {
      next(err);
    }
  },

  async copyDayTimetable(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.copyDayTimetable(req.body, getActor(req)), 'Day timetable copied');
    } catch (err) {
      next(err);
    }
  },

  async compareVersions(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.compareVersions(req.query), 'Version diff generated');
    } catch (err) {
      next(err);
    }
  },

  async listChangeRequests(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.listChangeRequests(req.query), 'Change requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async createChangeRequest(req, res, next) {
    try {
      return ApiResponse.created(res, await TimetableWorkflowService.createChangeRequest(req.body, getActor(req)), 'Timetable change request submitted');
    } catch (err) {
      next(err);
    }
  },

  async decideChangeRequest(req, res, next) {
    try {
      return ApiResponse.success(res, await TimetableWorkflowService.decideChangeRequest(req.params.id, req.body, getActor(req)), 'Change request updated');
    } catch (err) {
      next(err);
    }
  },
};
