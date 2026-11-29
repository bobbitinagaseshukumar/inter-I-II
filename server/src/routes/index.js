import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import settingsRoutes from './settingsRoutes.js';
import branchRoutes from './branchRoutes.js';
import timetableRoutes from './timetableRoutes.js';
import attendanceRoutes from './attendanceRoutes.js';
import marksRoutes from './marksRoutes.js';
import examinationRoutes from './examinationRoutes.js';
import feeRoutes from './feeRoutes.js';
import paymentRoutes from './paymentRoutes.js';
import admissionRoutes from './admissionRoutes.js';
import studentRoutes from './studentRoutes.js';
import academicRoutes from './academicRoutes.js';
import libraryRoutes from './libraryRoutes.js';
import superadminRoutes from './superadminRoutes.js';

const router = Router();

router.use('/', superadminRoutes);
router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/settings', settingsRoutes);
router.use('/branches', branchRoutes);
router.use('/timetables', timetableRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/marks', marksRoutes);
router.use('/examinations', examinationRoutes);
router.use('/fees', feeRoutes);
router.use('/payments', paymentRoutes);
router.use('/admissions', admissionRoutes);
router.use('/students', studentRoutes);
router.use('/guardians', studentRoutes);
router.use('/academics', academicRoutes);
router.use('/library', libraryRoutes);

export default router;
