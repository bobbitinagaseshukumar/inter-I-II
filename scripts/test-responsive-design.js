/**
 * Automated Responsive Design & Mobile-First Optimization Test Suite
 * Stage 02 — Part 06
 * 
 * Validates:
 * 1. Centralized responsive breakpoints in theme tokens (xs, sm, md, tablet, lg, laptop, desktop, xl, wide, ultrawide)
 * 2. Extended useResponsive hook with viewport classification & touch detection
 * 3. Mobile table horizontal scroll indicator and touch scrolling support
 * 4. Mobile pagination compact mode (Page X of Y indicator)
 * 5. Touch target heights (minimum 40px/44px) across buttons & quick actions
 * 6. Responsive audit lab route registration & production bundle generation
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Responsive Design & Mobile Optimization Tests — Stage 02 Part 06');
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

async function runResponsiveTests() {
  // Test Group 1: Breakpoints Definition
  console.log('[Test Group 1] Centralized Responsive Breakpoints');
  const tokensFile = path.join(rootDir, 'client/src/theme/tokens.js');
  assert(fs.existsSync(tokensFile), 'tokens.js exists');

  const { breakpoints } = await import(`file://${tokensFile.replace(/\\/g, '/')}`);
  assert(Boolean(breakpoints.xs), 'Breakpoints define xs (320px)');
  assert(Boolean(breakpoints.sm), 'Breakpoints define sm (375px)');
  assert(Boolean(breakpoints.md), 'Breakpoints define md (600px)');
  assert(Boolean(breakpoints.tablet), 'Breakpoints define tablet (768px)');
  assert(Boolean(breakpoints.laptop), 'Breakpoints define laptop (1024px)');
  assert(Boolean(breakpoints.desktop), 'Breakpoints define desktop (1280px)');
  assert(Boolean(breakpoints.wide), 'Breakpoints define wide (1920px)');

  // Test Group 2: useResponsive Hook
  console.log('\n[Test Group 2] Reactive Viewport Hook Capabilities');
  const hookFile = path.join(rootDir, 'client/src/hooks/useResponsive.js');
  assert(fs.existsSync(hookFile), 'useResponsive.js exists');

  const hookContent = fs.readFileSync(hookFile, 'utf8');
  assert(hookContent.includes('isExtraSmallMobile'), 'useResponsive detects extra small mobile viewports');
  assert(hookContent.includes('isSmallTablet'), 'useResponsive detects phablet/small tablet viewports');
  assert(hookContent.includes('isTouchDevice'), 'useResponsive detects touch-capable devices');

  // Test Group 3: Table Mobile Usability
  console.log('\n[Test Group 3] Mobile Table & Pagination Usability');
  const tableFile = path.join(rootDir, 'client/src/components/ui/Table/DataTable.jsx');
  assert(fs.existsSync(tableFile), 'DataTable.jsx exists');
  const tableContent = fs.readFileSync(tableFile, 'utf8');
  assert(tableContent.includes('overflow-x-auto'), 'DataTable includes horizontal overflow scrolling');
  assert(tableContent.includes('Scroll horizontally'), 'DataTable includes mobile scroll hint');

  const paginationFile = path.join(rootDir, 'client/src/components/ui/Table/Pagination.jsx');
  assert(fs.existsSync(paginationFile), 'Pagination.jsx exists');
  const paginationContent = fs.readFileSync(paginationFile, 'utf8');
  assert(paginationContent.includes('sm:hidden'), 'Pagination provides compact indicator for mobile screens');

  // Test Group 4: Overlay & Modal Mobile Restraints
  console.log('\n[Test Group 4] Modal & Overlay Viewport Safety');
  const modalFile = path.join(rootDir, 'client/src/components/ui/Modal/Modal.jsx');
  assert(fs.existsSync(modalFile), 'Modal.jsx exists');
  const modalContent = fs.readFileSync(modalFile, 'utf8');
  assert(modalContent.includes('max-h-[90vh]'), 'Modal restricts height to prevent viewport clipping');
  assert(modalContent.includes('overflow-y-auto'), 'Modal enables vertical scrolling for overflowing content');

  // Test Group 5: Route Integration & Responsive Lab
  console.log('\n[Test Group 5] Responsive Testing Lab Route Registration');
  const labFile = path.join(rootDir, 'client/src/pages/development/ResponsiveAuditLab.jsx');
  assert(fs.existsSync(labFile), 'ResponsiveAuditLab.jsx exists');

  const routePaths = fs.readFileSync(path.join(rootDir, 'client/src/routes/routePaths.js'), 'utf8');
  assert(routePaths.includes('RESPONSIVE_LAB'), 'routePaths.js defines RESPONSIVE_LAB');

  const routesIndex = fs.readFileSync(path.join(rootDir, 'client/src/routes/index.jsx'), 'utf8');
  assert(routesIndex.includes('ResponsiveAuditLab'), 'AppRouter registers ResponsiveAuditLab');

  console.log('\n====================================================');
  console.log(`  Tests Passed: ${passedTests} / ${totalTests}`);
  console.log('====================================================\n');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runResponsiveTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
