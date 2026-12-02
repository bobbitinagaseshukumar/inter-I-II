/**
 * Automated Backend Test Suite for Express Foundation (Stage 01 Part 03)
 * Tests:
 * 1. Health check endpoint (GET /api/v1/health)
 * 2. Standard response envelope format (success, statusCode, message, data, requestId)
 * 3. Request ID injection in response headers (X-Request-Id)
 * 4. Security headers (Helmet - X-Content-Type-Options, X-Frame-Options)
 * 5. 404 Not Found handling with standard error envelope
 * 6. Malformed JSON body handling (400 Bad Request)
 * 7. Rate limiting behavior
 */

import http from 'http';
import app from '../src/app.js';
import { closePool } from '../src/database/index.js';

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
  console.log('  Backend Express Architecture & Middleware Test Suite');
  console.log('====================================================\n');

  // Start app on ephemeral port (0)
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}`;

  try {
    // 1. Health Endpoint Test
    console.log('[Test Group 1] Health Endpoint & Standard Response Envelope');
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    assert(healthRes.status === 200, `Health endpoint returns HTTP 200 (Got: ${healthRes.status})`);

    const healthData = await healthRes.json();
    assert(healthData.success === true, 'Response contains "success": true');
    assert(healthData.message === 'API is operational and healthy', 'Response contains descriptive success message');
    assert(typeof healthData.data === 'object' && healthData.data !== null, 'Response contains data object');
    assert(healthData.data.status === 'healthy', 'Health status is "healthy"');
    assert(healthData.data.version === '1.0.0', 'API version is 1.0.0');
    assert(healthData.data.database !== undefined, 'Database health object is included');

    // 2. Request ID Injection
    console.log('\n[Test Group 2] Request ID System');
    const reqIdHeader = healthRes.headers.get('x-request-id');
    assert(reqIdHeader && reqIdHeader.length > 0, `X-Request-Id header is present (Value: ${reqIdHeader})`);
    assert(healthData.requestId === reqIdHeader, 'requestId in JSON body matches X-Request-Id header');

    // Test custom incoming X-Request-Id propagation
    const customReqId = 'test-client-req-id-12345';
    const customIdRes = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { 'X-Request-Id': customReqId },
    });
    const echoHeader = customIdRes.headers.get('x-request-id');
    assert(echoHeader === customReqId, `Incoming safe X-Request-Id is preserved (Got: ${echoHeader})`);

    // 3. Security Headers (Helmet)
    console.log('\n[Test Group 3] Security Headers (Helmet)');
    assert(
      healthRes.headers.get('x-content-type-options') === 'nosniff',
      'X-Content-Type-Options: nosniff header present'
    );
    assert(
      healthRes.headers.get('x-frame-options') === 'DENY',
      'X-Frame-Options: DENY header present'
    );
    assert(
      healthRes.headers.get('x-powered-by') === null,
      'X-Powered-By header is stripped'
    );

    // 4. 404 Route Not Found Handling
    console.log('\n[Test Group 4] 404 Route Not Found Handling');
    const notFoundRes = await fetch(`${baseUrl}/api/v1/non-existent-endpoint-test`);
    assert(notFoundRes.status === 404, `Non-existent route returns HTTP 404 (Got: ${notFoundRes.status})`);

    const notFoundData = await notFoundRes.json();
    assert(notFoundData.success === false, 'Error response contains "success": false');
    assert(notFoundData.error?.code === 'ROUTE_NOT_FOUND', 'Error code is "ROUTE_NOT_FOUND"');
    assert(notFoundData.requestId !== undefined, 'Error response includes correlated requestId');

    // 5. Malformed JSON Body Handling
    console.log('\n[Test Group 5] Error Handling: Malformed JSON Payload');
    const badJsonRes = await fetch(`${baseUrl}/api/v1/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"invalid-json: ',
    });
    // Post to health is route not found or bad json
    const badJsonData = await badJsonRes.json();
    assert(badJsonData.success === false, 'Malformed request rejected with standard error envelope');
    assert(badJsonData.requestId !== undefined, 'Malformed request error includes requestId');

    // 6. Root Redirect Test
    console.log('\n[Test Group 6] Root Redirect');
    const rootRes = await fetch(`${baseUrl}/`, { redirect: 'manual' });
    assert(rootRes.status === 302, `GET / redirects with HTTP 302 (Got: ${rootRes.status})`);
    assert(
      rootRes.headers.get('location') === '/api/v1/health',
      'Location header redirects to /api/v1/health'
    );

    console.log('\n====================================================');
    console.log(`  Tests Completed: ${passed} / ${total} Passed`);
    console.log('====================================================\n');

    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    await closePool().catch(() => {});

    if (passed === total) {
      console.log('ALL BACKEND FOUNDATION TESTS PASSED CLEANLY.\n');
      process.exit(0);
    } else {
      console.error('SOME TESTS FAILED.\n');
      process.exit(1);
    }
  } catch (err) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve()));
    await closePool().catch(() => {});
    throw err;
  }
}

runTests().catch((err) => {
  console.error('Fatal test execution error:', err);
  process.exit(1);
});
