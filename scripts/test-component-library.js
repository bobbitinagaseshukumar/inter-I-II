/**
 * Automated Component Library & Design System Primitives Test Suite (Stage 02 Part 03)
 * Validates:
 * 1. Form Validation Engine & Rules (required, email, phone, minLength, maxLength, numericRange, password, matches, custom)
 * 2. Advanced Form Components & Inputs (PhoneInput, DateInput, TimeInput, DateTimeInput, MultiSelect, FileUpload, FormField)
 * 3. Data Display Primitives (ProfileCard, KeyValueList, ProgressBar, CircularProgress, AvatarGroup)
 * 4. 16-State Centralized StatusBadge system
 * 5. DataTable, ActionMenu & Filter Architecture (FilterChips, FilterPanel, DateRangeFilter)
 * 6. Feedback & Notification Context (ToastProvider, useToast)
 * 7. Interactive Component Lab Route and Barrel Exports
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Component Library & Form System Tests — Stage 02 Part 03');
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

async function runComponentLibraryTests() {
  // Test Group 1: Validation Engine Unit Testing
  console.log('[Test Group 1] Client-side Form Validation Engine Verification');
  const validationFile = path.join(rootDir, 'client/src/utils/validation.js');
  assert(fs.existsSync(validationFile), 'utils/validation.js exists');

  const { validators, validateForm } = await import(`file://${validationFile.replace(/\\/g, '/')}`);
  
  // Test validators.required
  assert(validators.required('hello') === null, 'validators.required accepts valid string');
  assert(typeof validators.required('') === 'string', 'validators.required rejects empty string');
  assert(typeof validators.required(null) === 'string', 'validators.required rejects null');
  assert(typeof validators.required([]) === 'string', 'validators.required rejects empty array');
  assert(validators.required(['item']) === null, 'validators.required accepts populated array');

  // Test validators.email
  assert(validators.email('student@college.edu') === null, 'validators.email accepts valid academic email');
  assert(typeof validators.email('invalid-email') === 'string', 'validators.email rejects invalid format');

  // Test validators.phone
  assert(validators.phone('9876543210') === null, 'validators.phone accepts valid 10-digit phone');
  assert(typeof validators.phone('1234') === 'string', 'validators.phone rejects short phone number');

  // Test validators.numericRange (factory function: returns (value, fieldName) => string|null)
  const rangeValidator = validators.numericRange(0, 100);
  assert(rangeValidator(75) === null, 'validators.numericRange accepts value within range');
  assert(typeof rangeValidator(105) === 'string', 'validators.numericRange rejects value out of bounds');

  // Test validators.password
  assert(validators.password('StrongPass1!') === null, 'validators.password accepts complex password');
  assert(typeof validators.password('weak') === 'string', 'validators.password rejects weak password');

  // Test validateForm integration
  const schema = {
    name: [validators.required],
    email: [validators.required, validators.email],
    score: [validators.numericRange(0, 100)]
  };
  const validData = { name: 'Aarav Sharma', email: 'aarav@college.edu', score: 88 };
  const invalidData = { name: '', email: 'not-an-email', score: 150 };

  const validResult = validateForm(validData, schema);
  assert(validResult.isValid === true && Object.keys(validResult.errors).length === 0, 'validateForm succeeds on valid dataset');

  const invalidResult = validateForm(invalidData, schema);
  assert(invalidResult.isValid === false, 'validateForm fails on invalid dataset');
  assert(Boolean(invalidResult.errors.name), 'validateForm flags missing name');
  assert(Boolean(invalidResult.errors.email), 'validateForm flags bad email');
  assert(Boolean(invalidResult.errors.score), 'validateForm flags out of bound score');

  // Test Group 2: Advanced Form Components Verification
  console.log('\n[Test Group 2] Advanced Form & Input Components Existence');
  const inputComponents = [
    'PhoneInput.jsx',
    'DateInput.jsx',
    'TimeInput.jsx',
    'DateTimeInput.jsx',
    'MultiSelect.jsx',
    'FileUpload.jsx',
    'index.js'
  ];
  inputComponents.forEach((file) => {
    const filePath = path.join(rootDir, 'client/src/components/ui/Input', file);
    assert(fs.existsSync(filePath), `components/ui/Input/${file} exists`);
  });

  const formFieldPath = path.join(rootDir, 'client/src/components/ui/Form/FormField.jsx');
  assert(fs.existsSync(formFieldPath), 'components/ui/Form/FormField.jsx exists');

  // Test Group 3: Data Display Primitives
  console.log('\n[Test Group 3] Data Display Primitives Existence');
  assert(fs.existsSync(path.join(rootDir, 'client/src/components/ui/Card/ProfileCard.jsx')), 'ProfileCard.jsx exists');
  assert(fs.existsSync(path.join(rootDir, 'client/src/components/ui/Card/KeyValueList.jsx')), 'KeyValueList.jsx exists');
  assert(fs.existsSync(path.join(rootDir, 'client/src/components/ui/Feedback/ProgressBar.jsx')), 'ProgressBar.jsx (Linear & Circular) exists');
  assert(fs.existsSync(path.join(rootDir, 'client/src/components/ui/Avatar/AvatarGroup.jsx')), 'AvatarGroup.jsx exists');

  // Test Group 4: 16-State Centralized StatusBadge Mapping
  console.log('\n[Test Group 4] 16-State StatusBadge Mapping Validation');
  const statusBadgeFile = path.join(rootDir, 'client/src/components/ui/Badge/StatusBadge.jsx');
  assert(fs.existsSync(statusBadgeFile), 'StatusBadge.jsx exists');
  
  const statusBadgeContent = fs.readFileSync(statusBadgeFile, 'utf8');
  const expectedStatuses = [
    'active', 'approved', 'completed', 'paid', 'present', 'published',
    'pending', 'in_progress', 'late', 'submitted',
    'inactive', 'rejected', 'unpaid', 'overdue', 'absent', 'draft'
  ];
  expectedStatuses.forEach((status) => {
    assert(statusBadgeContent.includes(`${status}:`), `StatusBadge supports state '${status}'`);
  });

  // Test Group 5: DataTable, ActionMenu & Filter Components
  console.log('\n[Test Group 5] DataTable, ActionMenu & Filter Architecture');
  assert(fs.existsSync(path.join(rootDir, 'client/src/components/ui/Table/DataTable.jsx')), 'DataTable.jsx exists');
  assert(fs.existsSync(path.join(rootDir, 'client/src/components/ui/Dropdown/ActionMenu.jsx')), 'ActionMenu.jsx exists');
  assert(fs.existsSync(path.join(rootDir, 'client/src/components/ui/Filter/FilterChips.jsx')), 'FilterChips.jsx exists');
  assert(fs.existsSync(path.join(rootDir, 'client/src/components/ui/Filter/FilterPanel.jsx')), 'FilterPanel.jsx exists');
  assert(fs.existsSync(path.join(rootDir, 'client/src/components/ui/Filter/DateRangeFilter.jsx')), 'DateRangeFilter.jsx exists');

  // Test Group 6: Toast Notification System
  console.log('\n[Test Group 6] Toast Notification Architecture');
  assert(fs.existsSync(path.join(rootDir, 'client/src/context/ToastContext.jsx')), 'ToastContext.jsx exists');
  assert(fs.existsSync(path.join(rootDir, 'client/src/hooks/useToast.js')), 'useToast.js hook exists');
  const appContent = fs.readFileSync(path.join(rootDir, 'client/src/App.jsx'), 'utf8');
  assert(appContent.includes('ToastProvider'), 'App.jsx wraps routes in ToastProvider');

  // Test Group 7: Component Preview Lab & Barrel Exports
  console.log('\n[Test Group 7] Interactive Lab & UI Barrel Exports');
  const labPath = path.join(rootDir, 'client/src/pages/development/ComponentPreviewLab.jsx');
  assert(fs.existsSync(labPath), 'ComponentPreviewLab.jsx exists');
  
  const routesContent = fs.readFileSync(path.join(rootDir, 'client/src/routes/index.jsx'), 'utf8');
  assert(routesContent.includes('ComponentPreviewLab'), 'ComponentPreviewLab registered in AppRouter');

  // Verify sub-package index files export their core members
  const tableIndex = fs.readFileSync(path.join(rootDir, 'client/src/components/ui/Table/index.js'), 'utf8');
  assert(tableIndex.includes('DataTable'), 'ui/Table/index.js exports DataTable');

  const badgeIndex = fs.readFileSync(path.join(rootDir, 'client/src/components/ui/Badge/index.js'), 'utf8');
  assert(badgeIndex.includes('StatusBadge'), 'ui/Badge/index.js exports StatusBadge');

  const cardIndex = fs.readFileSync(path.join(rootDir, 'client/src/components/ui/Card/index.js'), 'utf8');
  assert(cardIndex.includes('ProfileCard'), 'ui/Card/index.js exports ProfileCard');
  assert(cardIndex.includes('KeyValueList'), 'ui/Card/index.js exports KeyValueList');

  const filterIndex = fs.readFileSync(path.join(rootDir, 'client/src/components/ui/Filter/index.js'), 'utf8');
  assert(filterIndex.includes('FilterChips'), 'ui/Filter/index.js exports FilterChips');

  const dropdownIndex = fs.readFileSync(path.join(rootDir, 'client/src/components/ui/Dropdown/index.js'), 'utf8');
  assert(dropdownIndex.includes('ActionMenu'), 'ui/Dropdown/index.js exports ActionMenu');

  console.log('\n====================================================');
  console.log(`  Tests Passed: ${passedTests} / ${totalTests}`);
  console.log('====================================================\n');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runComponentLibraryTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
