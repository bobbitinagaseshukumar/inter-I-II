import { Router } from 'express';
import { AcademicYearController } from '../controllers/academicYearController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { ROLES } from '../config/roles.js';
import {
  ayCreateWizardSchema,
  ayUpdateSchema,
  ayPeriodSchema,
  ayCalendarEventSchema,
  ayHolidaySchema,
  ayTransitionPreviewSchema,
} from '../validators/academicYear.schemas.js';

const router = Router();

const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];

// Academic Year Overview & Collection
router.get('/academic-years/dashboard', ...requireExecutive, AcademicYearController.getDashboard);
router.get('/academic-years/current', authenticateToken, AcademicYearController.getCurrent);
router.get('/academic-years/compare', ...requireExecutive, AcademicYearController.compare);
router.get('/academic-years/archives', ...requireExecutive, AcademicYearController.listArchives);
router.get('/academic-years', authenticateToken, AcademicYearController.list);
router.post('/academic-years', ...requireExecutive, validateRequest(ayCreateWizardSchema), AcademicYearController.create);
router.get('/academic-years/:id', authenticateToken, AcademicYearController.getOne);
router.get('/academic-years/:id/summary', authenticateToken, AcademicYearController.getOne);
router.patch('/academic-years/:id', ...requireExecutive, validateRequest(ayUpdateSchema), AcademicYearController.update);

// Lifecycle State Controls (Strictly Chairman)
router.post('/academic-years/:id/activate', ...requireChairman, AcademicYearController.activate);
router.post('/academic-years/:id/archive', ...requireChairman, AcademicYearController.archive);
router.post('/academic-years/:id/restore', ...requireChairman, AcademicYearController.restore);

// 10-Tab Settings
router.get('/academic-years/:id/settings', authenticateToken, AcademicYearController.getSettings);
router.patch('/academic-years/:id/settings', ...requireExecutive, AcademicYearController.updateSettings);

// Academic Periods
router.get('/academic-years/:id/periods', authenticateToken, AcademicYearController.listPeriods);
router.post('/academic-years/:id/periods', ...requireExecutive, validateRequest(ayPeriodSchema), AcademicYearController.createPeriod);
router.patch('/academic-periods/:id', ...requireExecutive, AcademicYearController.updatePeriod);
router.delete('/academic-periods/:id', ...requireExecutive, AcademicYearController.deletePeriod);

// Year-Wise Branches & Sections
router.get('/academic-years/:id/branches', authenticateToken, AcademicYearController.listBranches);
router.post('/academic-years/:id/branches', ...requireExecutive, AcademicYearController.upsertBranch);
router.get('/academic-years/:id/sections', authenticateToken, AcademicYearController.listSections);
router.post('/academic-years/:id/sections', ...requireExecutive, AcademicYearController.upsertSection);

// Calendar Events & Holidays (Portal Visibility Scoped on Read)
router.get('/academic-years/:id/calendar', authenticateToken, AcademicYearController.listCalendar);
router.post('/academic-calendar/events', ...requireExecutive, validateRequest(ayCalendarEventSchema), AcademicYearController.createEvent);
router.patch('/academic-calendar/events/:id', ...requireExecutive, AcademicYearController.updateEvent);
router.delete('/academic-calendar/events/:id', ...requireExecutive, AcademicYearController.deleteEvent);

router.get('/holidays', authenticateToken, AcademicYearController.listHolidays);
router.post('/holidays', ...requireExecutive, validateRequest(ayHolidaySchema), AcademicYearController.createHoliday);
router.patch('/holidays/:id', ...requireExecutive, AcademicYearController.updateHoliday);

// Year Transition Centre (Strictly Chairman Finalization & Rollout)
router.get('/academic-year-transitions', ...requireChairman, AcademicYearController.listTransitions);
router.post('/academic-year-transitions/preview', ...requireChairman, validateRequest(ayTransitionPreviewSchema), AcademicYearController.previewTransition);
router.post('/academic-year-transitions', ...requireChairman, enforceIdempotency(), AcademicYearController.executeTransition);
router.get('/academic-year-transitions/:id', ...requireChairman, AcademicYearController.getTransition);
router.post('/academic-year-transitions/:id/finalize', ...requireChairman, AcademicYearController.finalizeTransition);

export default router;
