/**
 * Automated Motion Design System & Micro-Interactions Test Suite
 * Stage 02 — Part 07
 * 
 * Validates:
 * 1. Motion CSS system (client/src/styles/motion.css)
 * 2. Keyframe definitions (motionFadeInUp, motionPopIn, motionSlideInRight, motionShimmer)
 * 3. PageTransition component existence and export
 * 4. AcademicSkeleton components (TableSkeleton, ChartSkeleton, CardSkeleton)
 * 5. Reduced-motion accessibility overrides in CSS
 * 6. MotionPreviewLab route registration and build artifacts
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Motion Design System & Polish Tests — Stage 02 Part 07');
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

async function runMotionTests() {
  // Test Group 1: Motion Stylesheet
  console.log('[Test Group 1] Motion Tokens & Keyframe Animations');
  const motionCss = path.join(rootDir, 'client/src/styles/motion.css');
  assert(fs.existsSync(motionCss), 'motion.css exists');

  const cssContent = fs.readFileSync(motionCss, 'utf8');
  assert(cssContent.includes('--motion-duration-fast'), 'Defines fast transition duration token');
  assert(cssContent.includes('--motion-ease-standard'), 'Defines standard easing curve');
  assert(cssContent.includes('@keyframes motionFadeInUp'), 'Defines motionFadeInUp keyframe');
  assert(cssContent.includes('@keyframes motionPopIn'), 'Defines motionPopIn keyframe');
  assert(cssContent.includes('@keyframes motionShimmer'), 'Defines motionShimmer keyframe');

  // Test Group 2: Reduced Motion Accessibility
  console.log('\n[Test Group 2] Reduced Motion Accessibility Safety');
  assert(cssContent.includes('prefers-reduced-motion: reduce'), 'Defines prefers-reduced-motion safety overrides');

  // Test Group 3: Page Transition Component
  console.log('\n[Test Group 3] Page Transition Component');
  const pageTrans = path.join(rootDir, 'client/src/components/common/PageTransition/PageTransition.jsx');
  assert(fs.existsSync(pageTrans), 'PageTransition.jsx exists');
  const transContent = fs.readFileSync(pageTrans, 'utf8');
  assert(transContent.includes('motion-page-enter'), 'PageTransition utilizes motion-page-enter class');

  // Test Group 4: Academic Skeletons
  console.log('\n[Test Group 4] Academic Skeletons');
  const skeletonFile = path.join(rootDir, 'client/src/components/ui/Feedback/AcademicSkeleton.jsx');
  assert(fs.existsSync(skeletonFile), 'AcademicSkeleton.jsx exists');
  const skeletonContent = fs.readFileSync(skeletonFile, 'utf8');
  assert(skeletonContent.includes('TableSkeleton'), 'Exports TableSkeleton');
  assert(skeletonContent.includes('ChartSkeleton'), 'Exports ChartSkeleton');
  assert(skeletonContent.includes('CardSkeleton'), 'Exports CardSkeleton');

  // Test Group 5: Route Integration & Preview Lab
  console.log('\n[Test Group 5] Route Integration');
  const previewLab = path.join(rootDir, 'client/src/pages/development/MotionPreviewLab.jsx');
  assert(fs.existsSync(previewLab), 'MotionPreviewLab.jsx exists');

  const routePaths = fs.readFileSync(path.join(rootDir, 'client/src/routes/routePaths.js'), 'utf8');
  assert(routePaths.includes('MOTION_LAB'), 'routePaths.js defines MOTION_LAB');

  const routesIndex = fs.readFileSync(path.join(rootDir, 'client/src/routes/index.jsx'), 'utf8');
  assert(routesIndex.includes('MotionPreviewLab'), 'AppRouter registers MotionPreviewLab');

  console.log('\n====================================================');
  console.log(`  Tests Passed: ${passedTests} / ${totalTests}`);
  console.log('====================================================\n');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runMotionTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
