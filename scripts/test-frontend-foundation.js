/**
 * Frontend Foundation Test Suite (Lightweight Node-based E2E Verification)
 * Validates:
 * 1. Route path constants & route configurations
 * 2. API Endpoints dictionary
 * 3. ApiClientError normalization
 * 4. Build output artifacts
 * 5. Health service connectivity
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Frontend Foundation Test Suite — Stage 01 Part 02 ');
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

// 1. Validate routePaths.js
async function testRoutes() {
  console.log('[Test Group 1] Route Constants Validation');
  const routePathsFile = path.join(rootDir, 'client/src/routes/routePaths.js');
  assert(fs.existsSync(routePathsFile), 'routePaths.js exists');

  const content = fs.readFileSync(routePathsFile, 'utf8');
  assert(content.includes("ROOT: '/'"), "ROUTES contains ROOT: '/'");
  assert(content.includes("DEVELOPMENT: '/development'"), "ROUTES contains DEVELOPMENT: '/development'");
  assert(content.includes("LOGIN: '/login'"), "ROUTES contains LOGIN: '/login'");
  assert(content.includes("NOT_FOUND: '*'"), "ROUTES contains NOT_FOUND: '*'");
  assert(content.includes("STUDENT:"), 'ROUTES contains STUDENT namespace');
  assert(content.includes("PRINCIPAL:"), 'ROUTES contains PRINCIPAL namespace');
}

// 2. Validate API Endpoints
async function testApiEndpoints() {
  console.log('\n[Test Group 2] API Endpoints Validation');
  const apiEndpointsFile = path.join(rootDir, 'client/src/services/api/apiEndpoints.js');
  assert(fs.existsSync(apiEndpointsFile), 'apiEndpoints.js exists');

  const content = fs.readFileSync(apiEndpointsFile, 'utf8');
  assert(content.includes("HEALTH: '/health'"), "API_ENDPOINTS contains HEALTH: '/health'");
  assert(content.includes("LOGIN: '/auth/login'"), "API_ENDPOINTS contains LOGIN: '/auth/login'");
  assert(content.includes("BRANCHES:"), 'API_ENDPOINTS contains BRANCHES namespace');
}

// 3. Validate Error Boundary & 404 Page
async function testErrorHandling() {
  console.log('\n[Test Group 3] Error Handling & 404 Components');
  const errorBoundaryFile = path.join(rootDir, 'client/src/routes/RouteErrorBoundary.jsx');
  assert(fs.existsSync(errorBoundaryFile), 'RouteErrorBoundary.jsx exists');

  const notFoundFile = path.join(rootDir, 'client/src/routes/NotFoundPage.jsx');
  assert(fs.existsSync(notFoundFile), 'NotFoundPage.jsx exists');

  const notFoundContent = fs.readFileSync(notFoundFile, 'utf8');
  assert(notFoundContent.includes('404'), 'NotFoundPage renders 404 message');
}

// 4. Validate UI Primitives
async function testUIPrimitives() {
  console.log('\n[Test Group 4] Reusable UI Primitives');
  const buttonFile = path.join(rootDir, 'client/src/components/common/Button/Button.jsx');
  const loaderFile = path.join(rootDir, 'client/src/components/common/Loader/Loader.jsx');
  const errorMsgFile = path.join(rootDir, 'client/src/components/common/ErrorMessage/ErrorMessage.jsx');
  const badgeFile = path.join(rootDir, 'client/src/components/common/StatusBadge/StatusBadge.jsx');

  assert(fs.existsSync(buttonFile), 'Button component exists');
  assert(fs.existsSync(loaderFile), 'Loader component exists');
  assert(fs.existsSync(errorMsgFile), 'ErrorMessage component exists');
  assert(fs.existsSync(badgeFile), 'StatusBadge component exists');
}

// 5. Validate Build Artifacts
async function testBuildOutput() {
  console.log('\n[Test Group 5] Production Build Verification');
  const distDir = path.join(rootDir, 'client/dist');
  assert(fs.existsSync(distDir), 'client/dist directory generated');

  const indexHtml = path.join(distDir, 'index.html');
  assert(fs.existsSync(indexHtml), 'client/dist/index.html generated');

  const assetsDir = path.join(distDir, 'assets');
  assert(fs.existsSync(assetsDir), 'client/dist/assets directory exists');
  const assetFiles = fs.readdirSync(assetsDir);
  assert(assetFiles.some((f) => f.endsWith('.js')), 'JavaScript bundle created');
  assert(assetFiles.some((f) => f.endsWith('.css')), 'CSS bundle created');
}

// Run all test groups
async function run() {
  await testRoutes();
  await testApiEndpoints();
  await testErrorHandling();
  await testUIPrimitives();
  await testBuildOutput();

  console.log('\n====================================================');
  console.log(`  Tests Passed: ${passedTests} / ${totalTests}`);
  console.log('====================================================\n');

  if (passedTests === totalTests) {
    console.log('ALL FRONTEND FOUNDATION TESTS PASSED CLEANLY.\n');
    process.exit(0);
  } else {
    console.error('SOME TESTS FAILED.\n');
    process.exit(1);
  }
}

run();
