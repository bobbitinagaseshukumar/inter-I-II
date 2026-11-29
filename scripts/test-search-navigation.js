/**
 * Automated Global Search, Command Palette & Navigation Interactions Test Suite
 * Stage 02 — Part 05
 * 
 * Validates:
 * 1. Global Search Modal & Overlay architecture
 * 2. Command Palette (Ctrl+K / Cmd+K) architecture
 * 3. Keyboard shortcut hook (useKeyboardShortcut)
 * 4. Notification Center with unread counts & categories
 * 5. QuickActionCard & QuickAccessBar components
 * 6. Isolated demonstration search & command datasets
 * 7. Route registration of SearchNavigationPreviewLab
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Search & Navigation Interaction Tests — Stage 02 Part 05');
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

async function runSearchNavigationTests() {
  // Test Group 1: Global Search & Command Palette Components
  console.log('[Test Group 1] Global Search & Command Palette');
  const searchModal = path.join(rootDir, 'client/src/components/search/GlobalSearchModal.jsx');
  assert(fs.existsSync(searchModal), 'GlobalSearchModal.jsx exists');

  const commandPalette = path.join(rootDir, 'client/src/components/search/CommandPalette.jsx');
  assert(fs.existsSync(commandPalette), 'CommandPalette.jsx exists');

  const searchIndex = path.join(rootDir, 'client/src/components/search/index.js');
  assert(fs.existsSync(searchIndex), 'components/search/index.js exists');

  const searchIndexContent = fs.readFileSync(searchIndex, 'utf8');
  assert(searchIndexContent.includes('GlobalSearchModal'), 'search/index.js exports GlobalSearchModal');
  assert(searchIndexContent.includes('CommandPalette'), 'search/index.js exports CommandPalette');

  // Test Group 2: Keyboard Shortcut Hook
  console.log('\n[Test Group 2] Keyboard Shortcut Infrastructure');
  const shortcutHook = path.join(rootDir, 'client/src/hooks/useKeyboardShortcut.js');
  assert(fs.existsSync(shortcutHook), 'useKeyboardShortcut.js exists');
  const hookContent = fs.readFileSync(shortcutHook, 'utf8');
  assert(hookContent.includes('ignoreInputs'), 'useKeyboardShortcut handles input focus detection safely');
  assert(hookContent.includes('ctrlOrCmd'), 'useKeyboardShortcut handles platform command keys');

  // Test Group 3: Navigation & Notification Center Components
  console.log('\n[Test Group 3] Notification Center & Quick Actions');
  const notifCenter = path.join(rootDir, 'client/src/components/navigation/NotificationCenter.jsx');
  assert(fs.existsSync(notifCenter), 'NotificationCenter.jsx exists');

  const quickActionCard = path.join(rootDir, 'client/src/components/navigation/QuickActionCard.jsx');
  assert(fs.existsSync(quickActionCard), 'QuickActionCard.jsx exists');

  const quickAccessBar = path.join(rootDir, 'client/src/components/navigation/QuickAccessBar.jsx');
  assert(fs.existsSync(quickAccessBar), 'QuickAccessBar.jsx exists');

  const navIndex = path.join(rootDir, 'client/src/components/navigation/index.js');
  assert(fs.existsSync(navIndex), 'components/navigation/index.js exists');

  const navIndexContent = fs.readFileSync(navIndex, 'utf8');
  assert(navIndexContent.includes('NotificationCenter'), 'navigation/index.js exports NotificationCenter');
  assert(navIndexContent.includes('QuickActionCard'), 'navigation/index.js exports QuickActionCard');
  assert(navIndexContent.includes('QuickAccessBar'), 'navigation/index.js exports QuickAccessBar');

  // Test Group 4: Mock Data Architecture
  console.log('\n[Test Group 4] Isolated Mock Search & Navigation Datasets');
  const mockDataFile = path.join(rootDir, 'client/src/data/mockSearchData.js');
  assert(fs.existsSync(mockDataFile), 'data/mockSearchData.js exists');

  const mockContent = fs.readFileSync(mockDataFile, 'utf8');
  assert(mockContent.includes('mockSearchEntities'), 'mockSearchData exports mockSearchEntities');
  assert(mockContent.includes('mockCommandPaletteActions'), 'mockSearchData exports mockCommandPaletteActions');
  assert(mockContent.includes('mockNotifications'), 'mockSearchData exports mockNotifications');

  // Test Group 5: Route Integration & Preview Lab
  console.log('\n[Test Group 5] Route Integration');
  const previewLab = path.join(rootDir, 'client/src/pages/development/SearchNavigationPreviewLab.jsx');
  assert(fs.existsSync(previewLab), 'SearchNavigationPreviewLab.jsx exists');

  const routePaths = fs.readFileSync(path.join(rootDir, 'client/src/routes/routePaths.js'), 'utf8');
  assert(routePaths.includes('SEARCH_NAV_LAB'), 'routePaths.js defines SEARCH_NAV_LAB');

  const routesIndex = fs.readFileSync(path.join(rootDir, 'client/src/routes/index.jsx'), 'utf8');
  assert(routesIndex.includes('SearchNavigationPreviewLab'), 'AppRouter registers SearchNavigationPreviewLab');

  console.log('\n====================================================');
  console.log(`  Tests Passed: ${passedTests} / ${totalTests}`);
  console.log('====================================================\n');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runSearchNavigationTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
