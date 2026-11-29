/**
 * Automated Global Layout & Navigation Shells Test Suite (Stage 02 Part 02)
 * Validates:
 * 1. Centralized navigation configuration across all 8 roles & public website
 * 2. Unknown & invalid role resilience
 * 3. Application layout shells (PublicLayout, DashboardLayout, AuthLayout, MinimalLayout)
 * 4. Layout sub-components (Header, Footer, Sidebar, Topbar, Breadcrumbs)
 * 5. Reusable page structure primitives (ResponsiveGrid, DashboardCard, ContentSection, etc.)
 * 6. Routing integration & production code-splitting
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Layout Architecture & Navigation Test Suite — Stage 02 Part 02');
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

async function runLayoutTests() {
  // Test Group 1: Navigation Configuration Verification
  console.log('[Test Group 1] Navigation Configuration Validation');
  const navConfigFile = path.join(rootDir, 'client/src/config/navigation.config.js');
  assert(fs.existsSync(navConfigFile), 'navigation.config.js exists');

  const navConfig = await import(`file://${navConfigFile.replace(/\\/g, '/')}`);
  assert(Array.isArray(navConfig.publicNavigation), 'publicNavigation is an array');
  assert(navConfig.publicNavigation.length >= 5, `publicNavigation has at least 5 links (Found: ${navConfig.publicNavigation.length})`);

  // Verify public footer structure
  assert(typeof navConfig.publicFooterConfig === 'object', 'publicFooterConfig is an object');
  assert(Boolean(navConfig.publicFooterConfig.institution?.name), 'publicFooterConfig contains institution details');
  assert(Array.isArray(navConfig.publicFooterConfig.academicStreams), 'publicFooterConfig contains academic streams');
  assert(Array.isArray(navConfig.publicFooterConfig.studentResources), 'publicFooterConfig contains student resources');
  assert(Boolean(navConfig.publicFooterConfig.contact?.phone), 'publicFooterConfig contains contact placeholders');

  // Verify all 8 roles in dashboardNavigations
  const expectedRoles = [
    'super_admin',
    'principal',
    'admin_staff',
    'faculty',
    'student',
    'parent',
    'accountant',
    'admission_staff',
  ];

  expectedRoles.forEach((role) => {
    assert(
      Array.isArray(navConfig.dashboardNavigations[role]),
      `dashboardNavigations includes role: ${role}`
    );
  });

  // Test Group 2: Resilience & Unknown Role Fallback
  console.log('\n[Test Group 2] Navigation Resilience & Role Fallback');
  const fallbackNull = navConfig.getNavigationForRole(null);
  assert(Array.isArray(fallbackNull), 'getNavigationForRole(null) returns safe array');

  const fallbackUndefined = navConfig.getNavigationForRole(undefined);
  assert(Array.isArray(fallbackUndefined), 'getNavigationForRole(undefined) returns safe array');

  const fallbackUnknown = navConfig.getNavigationForRole('non_existent_role_xyz');
  assert(Array.isArray(fallbackUnknown), 'getNavigationForRole(unknown) returns safe default navigation');

  const principalNav = navConfig.getNavigationForRole('principal');
  assert(principalNav.length > 0, 'getNavigationForRole("principal") returns structured groups');

  // Test Group 3: Layout Shell Components Existence
  console.log('\n[Test Group 3] Application Layout Shells');
  const layoutsDir = path.join(rootDir, 'client/src/layouts');
  assert(fs.existsSync(path.join(layoutsDir, 'PublicLayout.jsx')), 'PublicLayout.jsx exists');
  assert(fs.existsSync(path.join(layoutsDir, 'DashboardLayout.jsx')), 'DashboardLayout.jsx exists');
  assert(fs.existsSync(path.join(layoutsDir, 'AuthLayout.jsx')), 'AuthLayout.jsx exists');
  assert(fs.existsSync(path.join(layoutsDir, 'MinimalLayout.jsx')), 'MinimalLayout.jsx exists');
  assert(fs.existsSync(path.join(layoutsDir, 'DevelopmentLayout.jsx')), 'DevelopmentLayout.jsx exists');

  // Test Group 4: Layout Sub-Components Existence
  console.log('\n[Test Group 4] Layout Sub-Components');
  const layoutComponentsDir = path.join(rootDir, 'client/src/components/layout');
  assert(fs.existsSync(path.join(layoutComponentsDir, 'PublicHeader.jsx')), 'PublicHeader.jsx exists');
  assert(fs.existsSync(path.join(layoutComponentsDir, 'PublicFooter.jsx')), 'PublicFooter.jsx exists');
  assert(fs.existsSync(path.join(layoutComponentsDir, 'DashboardSidebar.jsx')), 'DashboardSidebar.jsx exists');
  assert(fs.existsSync(path.join(layoutComponentsDir, 'DashboardTopbar.jsx')), 'DashboardTopbar.jsx exists');
  assert(fs.existsSync(path.join(layoutComponentsDir, 'Breadcrumbs.jsx')), 'Breadcrumbs.jsx exists');
  assert(fs.existsSync(path.join(layoutComponentsDir, 'index.js')), 'layout/index.js barrel export exists');

  // Test Group 5: Reusable Page Structure Components
  console.log('\n[Test Group 5] Reusable Page Structure Primitives');
  const commonDir = path.join(rootDir, 'client/src/components/common');
  assert(fs.existsSync(path.join(commonDir, 'PageContainer/PageContainer.jsx')), 'PageContainer.jsx exists');
  assert(fs.existsSync(path.join(commonDir, 'PageHeader/PageHeader.jsx')), 'PageHeader.jsx exists');
  assert(fs.existsSync(path.join(commonDir, 'PageHeader/PageTitle.jsx')), 'PageTitle.jsx exists');
  assert(fs.existsSync(path.join(commonDir, 'ContentSection/ContentSection.jsx')), 'ContentSection.jsx exists');
  assert(fs.existsSync(path.join(commonDir, 'ResponsiveGrid/ResponsiveGrid.jsx')), 'ResponsiveGrid.jsx exists');
  assert(fs.existsSync(path.join(commonDir, 'DashboardCard/DashboardCard.jsx')), 'DashboardCard.jsx exists');
  assert(fs.existsSync(path.join(commonDir, 'LoadingSection/LoadingSection.jsx')), 'LoadingSection.jsx exists');
  assert(fs.existsSync(path.join(commonDir, 'ContentDivider/ContentDivider.jsx')), 'ContentDivider.jsx exists');

  // Test Group 6: Routing & Preview Integration
  console.log('\n[Test Group 6] Routing Integration & Preview Page');
  const routePaths = fs.readFileSync(path.join(rootDir, 'client/src/routes/routePaths.js'), 'utf8');
  assert(routePaths.includes("LAYOUT_PREVIEW: '/development/layouts'"), 'LAYOUT_PREVIEW route path registered in routePaths.js');

  const layoutPreviewPage = path.join(rootDir, 'client/src/pages/development/LayoutPreview.jsx');
  assert(fs.existsSync(layoutPreviewPage), 'LayoutPreview.jsx exists');

  const routerFile = fs.readFileSync(path.join(rootDir, 'client/src/routes/index.jsx'), 'utf8');
  assert(routerFile.includes('PublicLayout'), 'AppRouter utilizes PublicLayout');
  assert(routerFile.includes('DashboardLayout'), 'AppRouter utilizes DashboardLayout');
  assert(routerFile.includes('AuthLayout'), 'AppRouter utilizes AuthLayout');
  assert(routerFile.includes('MinimalLayout'), 'AppRouter utilizes MinimalLayout');

  console.log('\n====================================================');
  console.log(`  Layout Architecture Tests: ${passedTests} / ${totalTests} Passed`);
  console.log('====================================================\n');

  if (passedTests === totalTests) {
    console.log('ALL LAYOUT ARCHITECTURE & NAVIGATION TESTS PASSED CLEANLY.\n');
    process.exit(0);
  } else {
    console.error('SOME LAYOUT TESTS FAILED.\n');
    process.exit(1);
  }
}

runLayoutTests();
