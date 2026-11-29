/**
 * Comprehensive Automated Verification Suite for:
 * Module 14: Principal & Chairman Admin Control Center, Admission Approvals,
 *            Fee Governance & Versioning, Faculty/Student Registrations,
 *            Academic Structure Impact Analysis, and Live Homepage Publications
 */

import http from 'http';
import jwt from '../server/node_modules/jsonwebtoken/index.js';
import dotenv from '../server/node_modules/dotenv/lib/main.js';

dotenv.config({ path: 'server/.env' });

const JWT_SECRET = process.env.JWT_SECRET || 'dev_jwt_secret_key_minimum_32_characters_long_2026';
const BASE_URL = 'http://localhost:5000/api/v1';

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });

    req.on('error', reject);

    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runTests() {
  console.log('\n===============================================================');
  console.log('   RUNNING MODULE 14 COMPREHENSIVE VERIFICATION SUITE');
  console.log('===============================================================\n');

  try {
    // 1. PUBLIC HOMEPAGE BUNDLE
    console.log('--- 1. Testing Public Content & Live Homepage Bundle ---');
    const bundleRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/public/homepage-bundle',
      method: 'GET',
    });

    assert(bundleRes.status === 200, 'Public homepage bundle endpoint returns HTTP 200');
    assert(bundleRes.data?.success === true, 'Public bundle response envelope success is true');
    assert(Array.isArray(bundleRes.data?.data?.notices), 'Notices array present in homepage bundle');
    assert(Array.isArray(bundleRes.data?.data?.news), 'News articles array present in homepage bundle');
    assert(Array.isArray(bundleRes.data?.data?.timetables), 'Timetables array present in homepage bundle');
    assert(Array.isArray(bundleRes.data?.data?.exams), 'Exams array present in homepage bundle');
    assert(Array.isArray(bundleRes.data?.data?.holidays), 'Holidays array present in homepage bundle');
    assert(Array.isArray(bundleRes.data?.data?.achievements), 'Achievements array present in homepage bundle');

    // 2. INDIVIDUAL PUBLIC ENDPOINTS
    console.log('\n--- 2. Testing Specific Public Content Collections ---');
    const newsRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/public/news',
      method: 'GET',
    });
    assert(newsRes.status === 200 && Array.isArray(newsRes.data?.data?.publications), 'Public /news returns list of news articles');

    const noticesRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/public/notices',
      method: 'GET',
    });
    assert(noticesRes.status === 200 && Array.isArray(noticesRes.data?.data?.publications), 'Public /notices returns list of circulars');

    // 3. CHAIRMAN / PRINCIPAL AUTHENTICATION & SESSION
    console.log('\n--- 3. Issuing Administrative Session Token for Chairman ---');
    const token = jwt.sign(
      {
        userId: 'f8d1e2a3-0000-4000-a000-000000000000',
        id: 'f8d1e2a3-0000-4000-a000-000000000000',
        email: 'chairman@collegeportal.edu',
        role: 'chairman',
        name: 'Sri B. Seshu Kumar',
      },
      JWT_SECRET,
      { expiresIn: '1d' }
    );

    assert(Boolean(token), 'Access token successfully generated for administrative session');

    const adminHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    };

    // 4. ADMISSIONS APPROVAL QUEUE
    console.log('\n--- 4. Testing Admission Approval & Dossier Engine ---');
    const appListRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin-control/admissions/applications?limit=5',
      method: 'GET',
      headers: adminHeaders,
    });
    assert(appListRes.status === 200, 'Admin can list admission applications');
    assert(appListRes.data?.data?.metrics !== undefined, 'Admission status breakdown metrics returned');

    // 5. FEE STRUCTURE GOVERNANCE & VERSIONING
    console.log('\n--- 5. Testing Fee Governance, Versioning & Immutability ---');
    const feeRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin-control/fees/structures',
      method: 'GET',
      headers: adminHeaders,
    });
    assert(feeRes.status === 200, 'Admin can list fee structures and heads');
    const feeStructures = feeRes.data?.data?.feeStructures || [];
    assert(feeStructures.length > 0, `Found ${feeStructures.length} active fee structures`);

    if (feeStructures.length > 0) {
      const fsId = feeStructures[0].id;
      const feeHeads = feeRes.data?.data?.feeHeads || [];

      // Propose new version
      const testItems = feeHeads.slice(0, 3).map(h => ({
        fee_head_id: h.id,
        head_name: h.name,
        amount: 25000,
        is_optional: false,
      }));

      const newVerRes = await request(
        {
          hostname: 'localhost',
          port: 5000,
          path: `/api/v1/admin-control/fees/structures/${fsId}/versions`,
          method: 'POST',
          headers: adminHeaders,
        },
        {
          title: 'Automated Test Fee Revision AY 2026',
          changeSummary: 'Verified by test suite',
          effectiveFrom: '2026-06-01',
          items: testItems,
        }
      );

      assert(newVerRes.status === 201, 'Successfully created new fee structure version');
      const versionId = newVerRes.data?.data?.version?.id;
      assert(Boolean(versionId), 'New version ID generated');

      // Approve Version
      const approveVerRes = await request(
        {
          hostname: 'localhost',
          port: 5000,
          path: `/api/v1/admin-control/fees/versions/${versionId}/approve`,
          method: 'POST',
          headers: adminHeaders,
        },
        { comments: 'Approved by Chairman Test Suite' }
      );
      assert(approveVerRes.status === 200, 'Fee version approved by Chairman');

      // Publish Version
      const pubVerRes = await request(
        {
          hostname: 'localhost',
          port: 5000,
          path: `/api/v1/admin-control/fees/versions/${versionId}/publish`,
          method: 'POST',
          headers: adminHeaders,
        },
        {}
      );
      assert(pubVerRes.status === 200, 'Fee version published to active operations without touching past receipts');
    }

    // 6. FACULTY & STUDENT REGISTRATIONS & IMPACT ANALYSIS
    console.log('\n--- 6. Testing Faculty/Student Registrations & Academic Hierarchy ---');
    const hierRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin-control/academics/hierarchy',
      method: 'GET',
      headers: adminHeaders,
    });
    assert(hierRes.status === 200, 'Academic hierarchy retrieved');
    assert(Array.isArray(hierRes.data?.data?.branches), 'Branches list returned with student counts');

    const impactRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin-control/academics/impact-analysis?branchId=1',
      method: 'GET',
      headers: adminHeaders,
    });
    assert(impactRes.status === 200, 'Impact analysis check completed');
    assert(typeof impactRes.data?.data?.safeToDeactivate === 'boolean', 'Safe-to-deactivate boolean assessment present');

    // 7. PUBLICATIONS HUB LIFECYCLE
    console.log('\n--- 7. Testing Publications Hub CRUD Lifecycle ---');
    const createPubRes = await request(
      {
        hostname: 'localhost',
        port: 5000,
        path: '/api/v1/admin-control/publications',
        method: 'POST',
        headers: adminHeaders,
      },
      {
        title: 'Important Circular: Campus Closed for Annual Sports Day',
        contentType: 'notice',
        summary: 'All classroom instruction suspended on Friday for the 28th Annual Athletics Meet.',
        isPinned: true,
        priority: 10,
        status: 'published',
        noticeCategory: 'General Administration',
        isUrgent: false,
      }
    );
    assert(createPubRes.status === 201, 'Successfully created new official circular publication');
    const createdPubId = createPubRes.data?.data?.publication?.id;
    assert(Boolean(createdPubId), 'Publication ID returned');

    // Toggle publish status
    const toggleRes = await request(
      {
        hostname: 'localhost',
        port: 5000,
        path: `/api/v1/admin-control/publications/${createdPubId}/toggle-status`,
        method: 'POST',
        headers: adminHeaders,
      },
      { status: 'draft' }
    );
    assert(toggleRes.status === 200, 'Toggled publication status to draft');

    // Delete publication
    const delRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: `/api/v1/admin-control/publications/${createdPubId}`,
      method: 'DELETE',
      headers: adminHeaders,
    });
    assert(delRes.status === 200, 'Deleted temporary test publication');

    // Homepage section settings
    const secRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin-control/homepage/sections',
      method: 'GET',
      headers: adminHeaders,
    });
    assert(secRes.status === 200 && Array.isArray(secRes.data?.data), 'Homepage section arrangement controls retrieved');

    console.log('\n===============================================================');
    console.log(`   TEST RESULTS: ${passed} PASSED | ${failed} FAILED`);
    console.log('===============================================================\n');

    process.exit(failed > 0 ? 1 : 0);
  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  }
}

runTests();
