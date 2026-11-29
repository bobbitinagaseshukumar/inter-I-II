/**
 * Automated Design System & UI Components Test Suite (Stage 02 Part 01)
 * Validates:
 * 1. Design tokens (colors, typography, spacing, radius, shadows, z-index, breakpoints)
 * 2. Component library files & exports in client/src/components/ui/
 * 3. Form primitives & common layout components
 * 4. Design System Preview route registration
 * 5. Production build bundle inclusion
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Design System & UI Primitives Test Suite — Stage 02 Part 01');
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

async function runDesignSystemTests() {
  // Test Group 1: Design Tokens Verification
  console.log('[Test Group 1] Design Tokens & CSS Variables Validation');
  const tokensFile = path.join(rootDir, 'client/src/theme/tokens.js');
  const variablesCss = path.join(rootDir, 'client/src/styles/variables.css');

  assert(fs.existsSync(tokensFile), 'tokens.js exists');
  assert(fs.existsSync(variablesCss), 'variables.css exists');

  const tokens = await import(`file://${tokensFile.replace(/\\/g, '/')}`);
  assert(tokens.colors.primary.DEFAULT === '#183B56', 'Primary token is #183B56 (Institutional Navy)');
  assert(tokens.colors.accent.DEFAULT === '#C49A45', 'Accent token is #C49A45 (Academic Gold)');
  assert(tokens.colors.neutral.bgApp === '#F7F8FA', 'Background token is #F7F8FA (Warm Ivory)');
  assert(tokens.colors.neutral.surface === '#FFFFFF', 'Surface token is #FFFFFF (Pure White)');
  assert(tokens.colors.semantic.success.DEFAULT === '#21865B', 'Success token is #21865B');
  assert(tokens.colors.semantic.danger.DEFAULT === '#C84C4C', 'Danger token is #C84C4C');
  assert(tokens.colors.semantic.warning.DEFAULT === '#C58A28', 'Warning token is #C58A28');
  assert(tokens.colors.semantic.info.DEFAULT === '#3277A8', 'Info token is #3277A8');

  assert(Boolean(tokens.spacing[4]), 'Spacing token 4 exists (16px)');
  assert(Boolean(tokens.radius.md), 'Radius token md exists (8px)');
  assert(Boolean(tokens.shadows.md), 'Shadow token md exists');
  assert(Boolean(tokens.zIndex.modal), 'Z-Index modal token exists (1400)');
  assert(Boolean(tokens.breakpoints.tablet), 'Breakpoint tablet exists (768px)');

  // Test Group 2: Component Library Verification
  console.log('\n[Test Group 2] Reusable UI Components Architecture');
  const uiDir = path.join(rootDir, 'client/src/components/ui');

  const requiredComponents = [
    'Button/Button.jsx',
    'Button/IconButton.jsx',
    'Input/Input.jsx',
    'Input/Textarea.jsx',
    'Input/Select.jsx',
    'Form/Checkbox.jsx',
    'Form/Radio.jsx',
    'Form/Switch.jsx',
    'Form/FormLabel.jsx',
    'Badge/Badge.jsx',
    'Avatar/Avatar.jsx',
    'Card/Card.jsx',
    'Divider/Divider.jsx',
    'Tooltip/Tooltip.jsx',
    'Modal/Modal.jsx',
    'Modal/ConfirmDialog.jsx',
    'Drawer/Drawer.jsx',
    'Dropdown/Dropdown.jsx',
    'Tabs/Tabs.jsx',
    'Table/Table.jsx',
    'Table/Pagination.jsx',
    'Feedback/Spinner.jsx',
    'Feedback/Skeleton.jsx',
    'Feedback/Alert.jsx',
    'index.js',
  ];

  requiredComponents.forEach((comp) => {
    const compPath = path.join(uiDir, comp);
    assert(fs.existsSync(compPath), `UI component exists: ${comp}`);
  });

  // Test Group 3: Common Layout Primitives
  console.log('\n[Test Group 3] Common Layout Components');
  const commonDir = path.join(rootDir, 'client/src/components/common');
  assert(fs.existsSync(path.join(commonDir, 'PageHeader/PageHeader.jsx')), 'PageHeader.jsx exists');
  assert(fs.existsSync(path.join(commonDir, 'PageContainer/PageContainer.jsx')), 'PageContainer.jsx exists');
  assert(fs.existsSync(path.join(commonDir, 'SearchBar/SearchBar.jsx')), 'SearchBar.jsx exists');

  // Test Group 4: Design System Preview Route
  console.log('\n[Test Group 4] Design System Preview Route');
  const routePaths = fs.readFileSync(path.join(rootDir, 'client/src/routes/routePaths.js'), 'utf8');
  assert(routePaths.includes("DESIGN_SYSTEM: '/development/design-system'"), 'DESIGN_SYSTEM route path is defined');

  const previewPage = path.join(rootDir, 'client/src/pages/development/DesignSystemPreview.jsx');
  assert(fs.existsSync(previewPage), 'DesignSystemPreview.jsx exists');

  // Test Group 5: Production Build Artifacts
  console.log('\n[Test Group 5] Production Bundle Artifacts');
  const distDir = path.join(rootDir, 'client/dist/assets');
  assert(fs.existsSync(distDir), 'client/dist/assets exists');

  const distFiles = fs.readdirSync(distDir);
  const hasPreviewChunk = distFiles.some((f) => f.startsWith('DesignSystemPreview') && f.endsWith('.js'));
  assert(hasPreviewChunk, 'DesignSystemPreview code-split JS bundle generated in dist/assets');

  console.log('\n====================================================');
  console.log(`  Design System Tests: ${passedTests} / ${totalTests} Passed`);
  console.log('====================================================\n');

  if (passedTests === totalTests) {
    console.log('ALL DESIGN SYSTEM & UI COMPONENT TESTS PASSED CLEANLY.\n');
    process.exit(0);
  } else {
    console.error('SOME DESIGN SYSTEM TESTS FAILED.\n');
    process.exit(1);
  }
}

runDesignSystemTests();
