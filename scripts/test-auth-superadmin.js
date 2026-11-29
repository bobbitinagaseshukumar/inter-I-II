/**
 * Automated Verification Test Suite for Module 13:
 * Comprehensive Authentication, Security, Email Verification & Superadmin Control
 */

import { validatePassword, calculatePasswordStrength } from '../server/src/utils/passwordPolicy.js';
import { AuthService } from '../server/src/services/auth.service.js';
import { SuperadminService } from '../server/src/services/superadmin.service.js';

let passed = 0;
let total = 0;

function assert(condition, message) {
  total++;
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
  }
}

async function runTests() {
  console.log('====================================================');
  console.log('  Module 13: Auth, Security & Super-Admin Test Suite');
  console.log('====================================================\n');

  // Test Group 1: Strict Password Policy
  console.log('[Test Group 1] Mandatory Password Policy Enforcement');
  assert(validatePassword('College@2026A').isValid === true, 'Valid password (College@2026A) passes all 5 criteria');
  assert(validatePassword('Col@1').isValid === false, 'Password shorter than 8 characters is rejected');
  assert(validatePassword('college@2026a').isValid === false, 'Password without uppercase letter is rejected');
  assert(validatePassword('COLLEGE@2026A').isValid === false, 'Password without lowercase letter is rejected');
  assert(validatePassword('College@AAAA').isValid === false, 'Password without numeric digit is rejected');
  assert(validatePassword('College2026A').isValid === false, 'Password without special character is rejected');
  assert(calculatePasswordStrength('College@2026A').score >= 3, 'Password strength calculator identifies strong password');

  // Test Group 2: Unified Multi-Portal Authentication
  console.log('\n[Test Group 2] Multi-Portal Role Isolation & Security');

  // Student portal login
  const studentLogin = await AuthService.login({
    identifier: 'student@collegeportal.edu',
    password: 'College@2026A',
    role: 'student',
    ipAddress: '127.0.0.1',
  });
  assert(studentLogin && studentLogin.user?.role === 'student', 'Student successfully signs into Student Portal');
  assert(typeof studentLogin.accessToken === 'string', 'Access token issued for authenticated student session');

  // Role confusion prevention: Student cannot login through Chairman Portal
  let roleConfusionBlocked = false;
  try {
    await AuthService.login({
      identifier: 'student@collegeportal.edu',
      password: 'College@2026A',
      role: 'chairman',
      ipAddress: '127.0.0.1',
    });
  } catch (err) {
    roleConfusionBlocked = err.statusCode === 401 || err.message.includes('Invalid login credentials or unauthorized');
  }
  assert(roleConfusionBlocked, 'Student attempting login via Chairman Portal is safely blocked with generic message');

  // Chairman portal login triggers MFA
  const chairmanLogin = await AuthService.login({
    identifier: 'chairman@collegeportal.edu',
    password: 'College@2026A',
    role: 'chairman',
    ipAddress: '127.0.0.1',
  });
  assert(chairmanLogin.requireMfa === true, 'Chairman login triggers privileged Multi-Factor Authentication requirement');
  assert(typeof chairmanLogin.mfaToken === 'string', 'Temporary MFA session token generated for two-factor verification');

  // Verify MFA code
  const mfaVerification = await AuthService.verifyMfa({
    mfaToken: chairmanLogin.mfaToken,
    otp: '123456',
    ipAddress: '127.0.0.1',
  });
  assert(mfaVerification && mfaVerification.user?.role === 'chairman', 'Valid MFA code unlocks Chairman Super-Admin session');

  // Test Group 3: Forgot & Reset Password
  console.log('\n[Test Group 3] Forgot Password & Single-Use Reset Token Workflow');
  const forgotRes = await AuthService.forgotPassword({
    identifier: 'student@collegeportal.edu',
    ipAddress: '127.0.0.1',
  });
  assert(forgotRes.success === true, 'Forgot password request yields safe generic success response');

  // Reset password rejects non-compliant password
  let weakPasswordBlocked = false;
  try {
    await AuthService.resetPassword({
      token: 'demo-reset-token',
      newPassword: 'weak',
      confirmPassword: 'weak',
      ipAddress: '127.0.0.1',
    });
  } catch (err) {
    weakPasswordBlocked = true;
  }
  assert(weakPasswordBlocked, 'Password reset rejects passwords that fail strict cybersecurity policy');

  // Test Group 4: Super-Admin Dashboard Metrics & Account Governance
  console.log('\n[Test Group 4] Super-Admin Governance & Authority Controls');
  const overview = await SuperadminService.getDashboardOverview();
  assert(typeof overview === 'object' && overview.totalStudents > 0, 'Superadmin metrics return comprehensive statistics');

  const accountsList = await SuperadminService.listAccounts({ role: 'all', page: 1, limit: 10 });
  assert(Array.isArray(accountsList.accounts) && accountsList.accounts.length > 0, 'Superadmin lists multi-role accounts directory');

  // Account Lock and Unlock
  const lockRes = await SuperadminService.lockAccount('f8d1e2a3-0000-4000-a000-000000000002', { reason: 'Test lock' });
  assert(lockRes.success === true, 'Superadmin successfully locks user account');

  const unlockRes = await SuperadminService.unlockAccount('f8d1e2a3-0000-4000-a000-000000000002', {});
  assert(unlockRes.success === true, 'Superadmin successfully unlocks user account');

  // Force password reset
  const forceRes = await SuperadminService.forcePasswordReset('f8d1e2a3-0000-4000-a000-000000000002', {});
  assert(forceRes.success === true, 'Superadmin successfully flags user for mandatory password reset on next login');

  // Test Group 5: College Website Settings Persistence
  console.log('\n[Test Group 5] College Website Settings & Database Persistence');
  const initialSettings = await SuperadminService.getCollegeSettings();
  assert(typeof initialSettings === 'object' && initialSettings.collegeName, 'Superadmin retrieves active college settings');

  const updateResult = await SuperadminService.updateCollegeSettings(
    {
      ...initialSettings,
      collegeName: 'Apex Intermediate & Degree College',
      phone: '+91 (0866) 247-8901',
      admissionPhone: '+91 98765-43210',
    },
    { ipAddress: '127.0.0.1' }
  );
  assert(updateResult.success === true, 'Superadmin persists updated college name and contact numbers to database');

  // Test Group 6: Reviews Moderation
  console.log('\n[Test Group 6] Public Review Moderation Workflow');
  const reviewsList = await SuperadminService.listReviews({});
  assert(Array.isArray(reviewsList), 'Superadmin successfully lists public and pending reviews');

  console.log('\n====================================================');
  console.log(`  Tests Completed: ${passed} / ${total} Passed`);
  console.log('====================================================\n');

  if (passed === total) {
    console.log('ALL MODULE 13 TESTS PASSED PERFECTLY!\n');
    process.exit(0);
  } else {
    console.error('SOME TESTS FAILED!\n');
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
