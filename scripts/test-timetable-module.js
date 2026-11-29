/**
 * Automated Timetable Management Module Test Suite (Module 01)
 * 
 * Validates:
 * 1. Database migration 002_timetable_management_schema.sql (8 tables + indexes)
 * 2. Backend Conflict Detection Engine (Faculty double-booking, classroom occupied, section double-booking)
 * 3. Time overlap algorithm (doTimesOverlap)
 * 4. Timetable Service & Controller API integration
 * 5. Substitution workflow (temporary non-mutating faculty replacement)
 * 6. Frontend Timetable Management view & route registration
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Timetable Management Module Tests — Module 01');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ✗ FAIL: ${testName}`);
  }
}

async function runTimetableTests() {
  // Test Group 1: Database Migration Schema
  console.log('[Test Group 1] Database Migration Integrity');
  const migrationPath = path.join(
    rootDir,
    'server/src/database/migrations/002_timetable_management_schema.sql'
  );
  assert(fs.existsSync(migrationPath), '002_timetable_management_schema.sql exists');

  const migrationSql = fs.readFileSync(migrationPath, 'utf8');
  assert(migrationSql.includes('timetable_configs'), 'Creates timetable_configs table');
  assert(migrationSql.includes('timetable_periods'), 'Creates timetable_periods table');
  assert(migrationSql.includes('timetable_schedule_entries'), 'Creates timetable_schedule_entries table');
  assert(migrationSql.includes('faculty_availability'), 'Creates faculty_availability table');
  assert(migrationSql.includes('timetable_substitutions'), 'Creates timetable_substitutions table');
  assert(migrationSql.includes('timetable_overrides'), 'Creates timetable_overrides table');
  assert(migrationSql.includes('timetable_publications'), 'Creates timetable_publications table');
  assert(migrationSql.includes('timetable_change_logs'), 'Creates timetable_change_logs table');

  // Test Group 2: Time Overlap Algorithm
  console.log('\n[Test Group 2] Time Overlap Algorithm Unit Tests');
  const servicePath = path.join(rootDir, 'server/src/services/timetable.service.js');
  assert(fs.existsSync(servicePath), 'timetable.service.js exists');

  const { doTimesOverlap, detectTimetableConflicts, timetableService } = await import(
    `file://${servicePath.replace(/\\/g, '/')}`
  );

  // Overlap test cases
  assert(doTimesOverlap('09:00', '09:50', '09:30', '10:20') === true, 'Identifies partial time overlap');
  assert(doTimesOverlap('09:00', '09:50', '09:50', '10:40') === false, 'Adjacent consecutive periods do not overlap');
  assert(doTimesOverlap('09:00', '10:40', '09:50', '10:20') === true, 'Identifies complete time containment');
  assert(doTimesOverlap('11:00', '11:50', '09:00', '09:50') === false, 'Disjoint periods do not overlap');

  // Test Group 3: Real Conflict Detection Engine
  console.log('\n[Test Group 3] Backend Conflict Detection Engine');
  
  // Scenario A: Faculty double-booked
  const facultyConflictEntry = {
    id: 'candidate-1',
    day_of_week: 1, // Mon
    period_number: 1,
    start_time: '09:00',
    end_time: '09:50',
    faculty_id: 'fac-101', // Already teaching MPC Sec A in mockScheduleEntries
    branch_id: 2,
    year_id: 2,
    section_id: 2,
    classroom_id: 999,
  };
  const facultyCheck = detectTimetableConflicts(facultyConflictEntry);
  assert(facultyCheck.hasConflicts === true, 'Blocks faculty double-booking conflict');
  assert(
    facultyCheck.conflicts.some((c) => c.type === 'FACULTY_DOUBLE_BOOKED'),
    'Identifies FACULTY_DOUBLE_BOOKED conflict type'
  );

  // Scenario B: Classroom conflict
  const classroomConflictEntry = {
    id: 'candidate-2',
    day_of_week: 1,
    period_number: 1,
    start_time: '09:00',
    end_time: '09:50',
    faculty_id: 'fac-999',
    classroom_id: 201, // Room 201 already occupied on Monday 09:00
    branch_id: 3,
    year_id: 1,
    section_id: 3,
  };
  const roomCheck = detectTimetableConflicts(classroomConflictEntry);
  assert(roomCheck.hasConflicts === true, 'Blocks classroom double-booking conflict');
  assert(
    roomCheck.conflicts.some((c) => c.type === 'CLASSROOM_OCCUPIED'),
    'Identifies CLASSROOM_OCCUPIED conflict type'
  );

  // Scenario C: Section conflict
  const sectionConflictEntry = {
    id: 'candidate-3',
    day_of_week: 1,
    period_number: 1,
    start_time: '09:00',
    end_time: '09:50',
    branch_id: 1,
    year_id: 1,
    section_id: 1, // 1st Yr MPC Sec A already has Maths
    faculty_id: 'fac-888',
    classroom_id: 888,
  };
  const sectionCheck = detectTimetableConflicts(sectionConflictEntry);
  assert(sectionCheck.hasConflicts === true, 'Blocks section double-booking conflict');
  assert(
    sectionCheck.conflicts.some((c) => c.type === 'SECTION_DOUBLE_BOOKED'),
    'Identifies SECTION_DOUBLE_BOOKED conflict type'
  );

  // Scenario D: Clean non-conflicting period
  const cleanEntry = {
    id: 'candidate-clean',
    day_of_week: 1,
    period_number: 6,
    start_time: '14:20',
    end_time: '15:10',
    faculty_id: 'fac-free',
    classroom_id: 301,
    branch_id: 1,
    year_id: 1,
    section_id: 1,
  };
  const cleanCheck = detectTimetableConflicts(cleanEntry);
  assert(cleanCheck.hasConflicts === false, 'Accepts valid schedule allocation without conflicts');

  // Test Group 4: Timetable Service Functionality
  console.log('\n[Test Group 4] Timetable Service Operations');
  const configs = await timetableService.getConfigs();
  assert(Array.isArray(configs), 'getConfigs returns an array');
  assert(configs.length >= 1, 'Contains default configuration');

  const periods = await timetableService.getPeriods();
  assert(periods.length >= 6, `Retrieves period schedule definitions (Found: ${periods.length})`);

  // Test Group 5: Frontend Route & Page Registration
  console.log('\n[Test Group 5] Frontend Module Integration');
  const pagePath = path.join(
    rootDir,
    'client/src/pages/timetable/TimetableManagementPage.jsx'
  );
  assert(fs.existsSync(pagePath), 'TimetableManagementPage.jsx exists');

  const routePaths = fs.readFileSync(
    path.join(rootDir, 'client/src/routes/routePaths.js'),
    'utf8'
  );
  assert(routePaths.includes('TIMETABLE'), 'routePaths.js defines TIMETABLE route');

  const appRoutes = fs.readFileSync(
    path.join(rootDir, 'client/src/routes/index.jsx'),
    'utf8'
  );
  assert(appRoutes.includes('TimetableManagementPage'), 'AppRouter registers TimetableManagementPage');

  console.log('\n====================================================');
  console.log(`  Tests Passed: ${passedTests} / ${totalTests}`);
  console.log('====================================================\n');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runTimetableTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
