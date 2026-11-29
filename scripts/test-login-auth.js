import { AuthService } from '../server/src/services/auth.service.js';
import { closePool } from '../server/src/database/pool.js';

async function testAllRolesLogin() {
  console.log('========================================================================');
  console.log('   MULTI-ROLE AUTHENTICATION & LOGIN REDESIGN VERIFICATION');
  console.log('========================================================================\n');

  const testAccounts = [
    { role: 'student', identifier: 'student@collegeportal.edu', pass: 'College@2026A', expectedMfa: false },
    { role: 'faculty', identifier: 'faculty@collegeportal.edu', pass: 'College@2026A', expectedMfa: false },
    { role: 'principal', identifier: 'principal@collegeportal.edu', pass: 'College@2026A', expectedMfa: true },
    { role: 'chairman', identifier: 'chairman@collegeportal.edu', pass: 'College@2026A', expectedMfa: true },
    { role: 'parent', identifier: 'parent@collegeportal.edu', pass: 'College@2026A', expectedMfa: false },
    { role: 'accountant', identifier: 'accountant@collegeportal.edu', pass: 'College@2026A', expectedMfa: false },
  ];

  let passed = 0;

  for (const acc of testAccounts) {
    try {
      console.log(`Testing Login for Role: [${acc.role.toUpperCase()}] (${acc.identifier})...`);
      const result = await AuthService.login({
        identifier: acc.identifier,
        password: acc.pass,
        role: acc.role,
        ipAddress: '127.0.0.1',
        userAgent: 'TestRunner/1.0',
      });

      if (acc.expectedMfa) {
        if (result.requireMfa && result.mfaToken) {
          console.log(`  ✅ PASS: Privileged MFA triggered correctly for ${acc.role}.`);
          passed++;
        } else {
          console.error(`  ❌ FAIL: Expected MFA for ${acc.role}, but received direct login.`);
        }
      } else {
        if (result.user && result.accessToken) {
          console.log(`  ✅ PASS: Successfully authenticated ${acc.role} (${result.user.name}).`);
          passed++;
        } else {
          console.error(`  ❌ FAIL: Authentication failed for ${acc.role}.`, result);
        }
      }
    } catch (err) {
      console.error(`  ❌ FAIL: Error authenticating ${acc.role}:`, err.message);
    }
  }

  console.log('\n========================================================================');
  console.log(`Result: ${passed}/${testAccounts.length} roles verified successfully.`);
  console.log('========================================================================\n');

  await closePool();
}

testAllRolesLogin().catch(async (e) => {
  console.error('Test suite error:', e);
  await closePool();
  process.exit(1);
});
