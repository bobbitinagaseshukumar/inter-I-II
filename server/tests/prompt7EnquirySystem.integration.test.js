/**
 * Prompt 7: Website Enquiry, Contact Form, Admission Lead, Campus Visit,
 * Callback, Assignments, Internal Notes, Follow-ups, Email Responses,
 * Admission Conversion & Versioned Dynamic Form Builder Verification
 */

import http from 'http';
import assert from 'assert';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';
import { StorageService } from '../src/services/storage.service.js';

let server;
let baseUrl;

const req = async (method, urlPath, { token = null, body = null } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  const buf = Buffer.from(text, 'utf8');
  return { status: res.status, headers: res.headers, json, text, buf };
};

const reqBinary = async (urlPath, { token = null } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, { method: 'GET', headers });
  const ab = await res.arrayBuffer();
  return { status: res.status, headers: res.headers, buf: Buffer.from(ab) };
};

async function run() {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  console.log('\n=== Prompt 7 Website Enquiry & Contact Management Verification ===');

  const suffix = Date.now().toString(36);
  const createdEnquiryIds = [];
  const createdApplicationIds = [];
  const createdStorageKeys = [];
  let createdCategoryId = null;
  let createdFormId = null;

  try {
    const usersRes = await query(`
      SELECT u.id, u.email, LOWER(r.name) AS role_name
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.is_active = TRUE AND COALESCE(u.is_deleted, FALSE) = FALSE
        AND LOWER(r.name) IN ('chairman', 'principal', 'admission_staff', 'student', 'faculty')
    `);
    const chairman = usersRes.rows.find((u) => u.role_name === 'chairman');
    const principal = usersRes.rows.find((u) => u.role_name === 'principal');
    const admissionStaff = usersRes.rows.find((u) => u.role_name === 'admission_staff');
    const student = usersRes.rows.find((u) => u.role_name === 'student');
    const faculty = usersRes.rows.find((u) => u.role_name === 'faculty');
    assert(chairman && student && faculty, 'Active Chairman, Student, and Faculty accounts are required');

    const sign = (u, role) => jwt.sign({ userId: u.id, email: u.email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairmanToken = sign(chairman, 'chairman');
    const principalToken = principal ? sign(principal, 'principal') : chairmanToken;
    const admissionToken = admissionStaff ? sign(admissionStaff, 'admission_staff') : principalToken;
    const studentToken = sign(student, 'student');
    const facultyToken = sign(faculty, 'faculty');
    const assigneeUser = admissionStaff || principal || chairman;

    // -----------------------------------------------------------------------
    // 1. Public Config, Honeypot Spam Block & Duplicate Rapid Protection
    // -----------------------------------------------------------------------
    const cfgRes = await req('GET', '/public/enquiries/config');
    assert.strictEqual(cfgRes.status, 200, 'Public enquiry config must load');
    assert(Array.isArray(cfgRes.json.data.categories) && cfgRes.json.data.categories.length >= 1, 'Categories populated');
    assert(Array.isArray(cfgRes.json.data.branches) && cfgRes.json.data.branches.length >= 1, 'Branches populated');
    assert(Array.isArray(cfgRes.json.data.forms) && cfgRes.json.data.forms.length >= 4, 'System forms populated');

    const spamRes = await req('POST', '/public/enquiries/submit', {
      body: {
        full_name: 'Spam Bot',
        email: `bot-${suffix}@example.com`,
        phone: '9999900000',
        subject: 'Spam check',
        message: 'Spam payload',
        website_hp: 'http://spam-link.example',
      },
    });
    assert.strictEqual(spamRes.status, 400, 'Honeypot spam field must reject submission');

    // -----------------------------------------------------------------------
    // 2. General Contact Submission with Private PDF Attachment Upload & Notification
    // -----------------------------------------------------------------------
    const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n', 'utf8');
    const contactPayload = {
      full_name: `Visitor ${suffix}`,
      email: `visitor-${suffix}@example.com`,
      phone: '9876543210',
      enquiry_type: 'general',
      subject: `General Information ${suffix}`,
      message: 'Please share library timings and hostel fee brochure.',
      source_page: '/contact',
      form_key: 'contact_form',
      consent: true,
      attachment: {
        original_filename: 'query-doc.pdf',
        mime_type: 'application/pdf',
        data_base64: `data:application/pdf;base64,${pdfBytes.toString('base64')}`,
      },
    };
    const subContact = await req('POST', '/public/enquiries/submit', { body: contactPayload });
    assert.strictEqual(subContact.status, 201, `Contact submission should return 201, got ${subContact.status}: ${subContact.text}`);
    assert(subContact.json.data.reference_number.startsWith('ENQ-'), 'Reference number starts with ENQ-');
    const contactId = subContact.json.data.id;
    createdEnquiryIds.push(contactId);

    // Duplicate protection check within 3 minutes
    const dupContact = await req('POST', '/public/enquiries/submit', { body: contactPayload });
    assert.strictEqual(dupContact.status, 409, 'Immediate duplicate submission must be rejected with 409');

    // -----------------------------------------------------------------------
    // 3. RBAC & Private Attachment Authorization Isolation
    // -----------------------------------------------------------------------
    const unauthList = await req('GET', '/enquiries');
    assert.strictEqual(unauthList.status, 401, 'Unauthenticated admin enquiry list must return 401');

    const studentList = await req('GET', '/enquiries', { token: studentToken });
    assert.strictEqual(studentList.status, 403, 'Student role must be blocked from enquiry portal');

    const facultyList = await req('GET', '/enquiries', { token: facultyToken });
    assert.strictEqual(facultyList.status, 403, 'Faculty role must be blocked from enquiry portal');

    // Public endpoints must NOT expose visitor submissions
    assert.strictEqual(JSON.stringify(cfgRes.json).includes(`visitor-${suffix}@example.com`), false, 'Public config must never leak PII');

    const detContact = await req('GET', `/enquiries/${contactId}`, { token: chairmanToken });
    assert.strictEqual(detContact.status, 200, 'Chairman can inspect enquiry detail');
    assert.strictEqual(detContact.json.data.attachments.length, 1, 'Attachment recorded cleanly');
    const attId = detContact.json.data.attachments[0].id;

    // Fetch storage key for cleanup later
    const attRow = await query(`SELECT storage_key FROM website_enquiry_attachments WHERE id = $1`, [attId]);
    if (attRow.rows[0]?.storage_key) createdStorageKeys.push(attRow.rows[0].storage_key);

    const unauthDl = await reqBinary(`/enquiries/attachments/${attId}/download`);
    assert.strictEqual(unauthDl.status, 401, 'Attachment download without auth must fail');
    const studentDl = await reqBinary(`/enquiries/attachments/${attId}/download`, { token: studentToken });
    assert.strictEqual(studentDl.status, 403, 'Attachment download for student must fail');
    const staffDl = await reqBinary(`/enquiries/attachments/${attId}/download`, { token: admissionToken });
    assert.strictEqual(staffDl.status, 200, 'Authorized staff can download enquiry attachment');
    assert.strictEqual(staffDl.buf.toString('utf8'), pdfBytes.toString('utf8'), 'Downloaded attachment bytes match uploaded PDF');

    // Verify staff targeted notification created
    const notifRes = await query(
      `SELECT COUNT(*)::int AS c FROM notifications WHERE related_entity_type = 'website_contact_enquiry' AND related_entity_id = $1`,
      [String(contactId)]
    );
    assert(notifRes.rows[0].c >= 1, 'Target staff notification created for submitted enquiry');

    // -----------------------------------------------------------------------
    // 4. Assignment, Confidential Internal Notes, Follow-up & Email Response
    // -----------------------------------------------------------------------
    const assignRes = await req('POST', `/enquiries/${contactId}/assign`, {
      token: chairmanToken,
      body: { assigned_user_id: assigneeUser.id, reason: 'Route to desk officer' },
    });
    assert.strictEqual(assignRes.status, 200, 'Chairman/Principal can assign enquiry');
    assert.strictEqual(assignRes.json.data.assigned_to, assigneeUser.id);
    assert.strictEqual(assignRes.json.data.status, 'assigned');

    const secretNotePhrase = `CONFIDENTIAL_FEE_OVERRIDE_SECRET_${suffix}`;
    const noteRes = await req('POST', `/enquiries/${contactId}/notes`, {
      token: admissionToken,
      body: { note: secretNotePhrase },
    });
    assert.strictEqual(noteRes.status, 201, 'Internal note saved');
    assert.strictEqual(noteRes.json.data.visibility, 'internal');

    const followupRes = await req('POST', `/enquiries/${contactId}/followups`, {
      token: admissionToken,
      body: {
        scheduled_at: new Date(Date.now() + 86_400_000).toISOString(),
        followup_method: 'phone',
        notes: 'Call parent at 10 AM',
      },
    });
    assert.strictEqual(followupRes.status, 201, 'Follow-up scheduled');
    const followupId = followupRes.json.data.id;

    const completeFollowup = await req('POST', `/enquiries/followups/${followupId}/complete`, {
      token: admissionToken,
      body: { outcome: 'contacted', notes: 'Parent confirmed fee details' },
    });
    assert.strictEqual(completeFollowup.status, 200, 'Follow-up completed');
    assert(Boolean(completeFollowup.json.data.completed_at), 'Follow-up completed_at stamped');
    assert.strictEqual(completeFollowup.json.data.outcome, 'contacted');

    const replyRes = await req('POST', `/enquiries/${contactId}/respond`, {
      token: admissionToken,
      body: {
        subject: `Response to ${suffix}`,
        response_content: '<p>Dear Visitor, Library timings are 8 AM to 7 PM.</p>',
      },
    });
    assert.strictEqual(replyRes.status, 201, 'Email response logged');
    assert(['accepted_by_provider', 'simulated', 'failed'].includes(replyRes.json.data.delivery_status));
    assert.strictEqual(String(replyRes.json.data.response_content).includes(secretNotePhrase), false, 'Internal note must NEVER be included in outgoing email');

    const retryRes = await req('POST', `/enquiries/responses/${replyRes.json.data.id}/retry`, { token: admissionToken });
    assert.strictEqual(retryRes.status, 200, 'Retry email dispatch endpoint works');

    // -----------------------------------------------------------------------
    // 5. Admission Enquiry -> Must NOT Auto-Enroll -> Controlled DRAFT Conversion
    // -----------------------------------------------------------------------
    const admEnqRes = await req('POST', '/public/enquiries/submit', {
      body: {
        full_name: `Aspirant ${suffix}`,
        email: `aspirant-${suffix}@example.com`,
        phone: '9876501234',
        enquiry_type: 'admission',
        branch_interested: 'MPC',
        parent_guardian_name: 'Parent Guardian',
        current_qualification: 'SSC 95%',
        subject: `MPC Admission Enquiry ${suffix}`,
        message: 'Interested in MPC Inter 1st Year scholarship details.',
        form_key: 'admission_enquiry',
        consent: true,
      },
    });
    assert.strictEqual(admEnqRes.status, 201, 'Admission enquiry submitted');
    const admEnqId = admEnqRes.json.data.id;
    createdEnquiryIds.push(admEnqId);
    assert.strictEqual(admEnqRes.json.data.status, 'new', 'Admission enquiry starts in new queue');
    assert(!admEnqRes.json.data.converted_application_id, 'Must NOT auto-create/enroll student or application automatically');

    // Admission staff conversion check (only Chairman or Principal can convert per RBAC route, or Principal test):
    const convRes = await req('POST', `/enquiries/${admEnqId}/convert-admission`, { token: principalToken });
    assert.strictEqual(convRes.status, 201, `Principal can convert enquiry to DRAFT application: ${convRes.text}`);
    assert.strictEqual(convRes.json.data.status, 'DRAFT', 'Converted application MUST start in DRAFT status, never auto-enrolled');
    createdApplicationIds.push(convRes.json.data.id);

    const dupConv = await req('POST', `/enquiries/${admEnqId}/convert-admission`, { token: chairmanToken });
    assert.strictEqual(dupConv.status, 409, 'Duplicate conversion of same enquiry must be rejected');

    // -----------------------------------------------------------------------
    // 6. Campus Visit Request -> Never Auto-Confirmed -> Manual Review + Callback
    // -----------------------------------------------------------------------
    const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const visitRes = await req('POST', '/public/enquiries/submit', {
      body: {
        full_name: `Campus Visitor ${suffix}`,
        email: `visit-${suffix}@example.com`,
        phone: '9876511111',
        enquiry_type: 'visit',
        preferred_visit_date: tomorrow,
        preferred_time_range: '11:30 AM - 01:00 PM',
        visitor_count: 3,
        visitor_type: 'Parent & Student',
        subject: `Guided Campus Tour ${suffix}`,
        message: 'Want to tour Physics & Chemistry labs.',
        form_key: 'campus_visit',
        consent: true,
      },
    });
    assert.strictEqual(visitRes.status, 201, 'Campus visit submitted');
    const visitId = visitRes.json.data.id;
    createdEnquiryIds.push(visitId);
    assert.strictEqual(visitRes.json.data.status, 'new', 'Campus visit must NEVER be auto-approved');

    const visitReview = await req('POST', `/enquiries/${visitId}/visit-review`, {
      token: admissionToken,
      body: { decision: 'approved', remarks: 'Confirmed with Admissions Counselor' },
    });
    assert.strictEqual(visitReview.status, 200, 'Staff can confirm campus visit');

    const cbRes = await req('POST', '/public/enquiries/submit', {
      body: {
        full_name: `Callback Parent ${suffix}`,
        phone: '9876522222',
        enquiry_type: 'callback',
        preferred_callback_time: 'Morning (09:30 AM - 12:30 PM)',
        subject: `Callback Request ${suffix}`,
        message: 'Call back about MPC transport bus route',
        form_key: 'callback_request',
        consent: true,
      },
    });
    assert.strictEqual(cbRes.status, 201, 'Callback request submitted');
    createdEnquiryIds.push(cbRes.json.data.id);

    // -----------------------------------------------------------------------
    // 7. Dynamic Form Builder Validation, Publishing, Version Isolation
    // -----------------------------------------------------------------------
    // Admission staff CANNOT modify system forms/categories (Chairman only)
    const staffCatForbidden = await req('POST', '/enquiries/categories', {
      token: admissionToken,
      body: { category_key: `blocked_${suffix}`, name: 'Blocked Category' },
    });
    assert.strictEqual(staffCatForbidden.status, 403, 'Non-chairman staff cannot create enquiry categories');

    const badForm = await req('POST', '/enquiries/forms', {
      token: chairmanToken,
      body: {
        form_name: `Bad Form ${suffix}`,
        form_key: `bad_form_${suffix}`,
        schema_json: [{ key: 'evil', label: '<script>alert(1)</script>', type: 'javascript_eval' }],
        publish: true,
      },
    });
    assert.strictEqual(badForm.status, 400, 'Unsafe field type / script injection rejected cleanly');

    const customFormKey = `scholarship_help_${suffix}`;
    const v1Save = await req('POST', '/enquiries/forms', {
      token: chairmanToken,
      body: {
        form_name: `Scholarship Desk ${suffix}`,
        form_key: customFormKey,
        form_type: 'custom',
        description: 'Ask about merit scholarships',
        schema_json: [
          { key: 'full_name', label: 'Student Name', type: 'text', required: true },
          { key: 'email', label: 'Email', type: 'email', required: true },
          { key: 'phone', label: 'Phone', type: 'phone', required: true },
          { key: 'exam_score', label: 'SSC Percentage', type: 'number', required: true },
        ],
        publish: true,
      },
    });
    assert.strictEqual(v1Save.status, 200, 'Custom form v1 published');
    createdFormId = v1Save.json.data.form.id;

    // Submit enquiry against v1
    const v1Sub = await req('POST', '/public/enquiries/submit', {
      body: {
        full_name: `Scholar ${suffix}`,
        email: `scholar-${suffix}@example.com`,
        phone: '9876533333',
        enquiry_type: 'custom',
        subject: `Scholarship Question ${suffix}`,
        message: 'Query from v1 form',
        form_key: customFormKey,
        custom_fields_json: { exam_score: '98.4' },
        consent: true,
      },
    });
    assert.strictEqual(v1Sub.status, 201, 'v1 custom form submission succeeds');
    createdEnquiryIds.push(v1Sub.json.data.id);

    // Publish v2 with updated schema
    const v2Save = await req('POST', '/enquiries/forms', {
      token: chairmanToken,
      body: {
        form_name: `Scholarship Desk ${suffix} v2`,
        form_key: customFormKey,
        form_type: 'custom',
        schema_json: [
          { key: 'full_name', label: 'Student Full Name', type: 'text', required: true },
          { key: 'category', label: 'Quota', type: 'select', options: ['Merit', 'Sports'], required: false },
        ],
        publish: true,
      },
    });
    assert.strictEqual(v2Save.status, 200, 'Custom form v2 published');
    assert.strictEqual(v2Save.json.data.version.version_number, 2, 'Version incremented to 2');

    const v1Check = await req('GET', `/enquiries/${v1Sub.json.data.id}`, { token: chairmanToken });
    assert.strictEqual(v1Check.status, 200);
    assert.strictEqual(v1Check.json.data.formVersion.version_number, 1, 'Historical v1 enquiry preserves v1 schema version!');

    // -----------------------------------------------------------------------
    // 8. Overview Metrics, Reports, Bulk Assign & CSV Export
    // -----------------------------------------------------------------------
    const bulkRes = await req('POST', '/enquiries/bulk-assign', {
      token: chairmanToken,
      body: { enquiry_ids: [visitId, cbRes.json.data.id], assigned_user_id: assigneeUser.id },
    });
    assert.strictEqual(bulkRes.status, 200, 'Bulk assignment succeeded');
    assert.strictEqual(bulkRes.json.data.assignedCount, 2);

    const repRes = await req('GET', '/enquiries/reports', { token: chairmanToken });
    assert.strictEqual(repRes.status, 200, 'Reports endpoint succeeded');
    assert(repRes.json.data.overview.total >= createdEnquiryIds.length);

    const csvRes = await req('GET', '/enquiries/export/csv', { token: chairmanToken });
    assert.strictEqual(csvRes.status, 200, 'CSV export succeeded');
    assert(csvRes.text.includes('"Reference","Category","Status"'), 'CSV headers present');
    assert(csvRes.text.includes(subContact.json.data.reference_number), 'Submitted enquiry present in CSV export');

    console.log('✓ All Prompt 7 functional, workflow, versioning & security checks PASSED!');
  } finally {
    // Clean up test rows & uploaded attachments cleanly
    for (const key of createdStorageKeys) {
      await StorageService.deleteMediaObject(key).catch(() => {});
    }
    if (createdEnquiryIds.length) {
      await query(`DELETE FROM notifications WHERE related_entity_type = 'website_contact_enquiry' AND related_entity_id = ANY($1::text[])`, [
        createdEnquiryIds.map(String),
      ]).catch(() => {});
      await query(`DELETE FROM email_dispatch_logs WHERE related_entity_type = 'website_contact_enquiry' AND related_entity_id = ANY($1::text[])`, [
        createdEnquiryIds.map(String),
      ]).catch(() => {});
      await query(`DELETE FROM website_contact_enquiries WHERE id = ANY($1::uuid[])`, [createdEnquiryIds]).catch(() => {});
    }
    if (createdApplicationIds.length) {
      await query(`DELETE FROM admission_applications WHERE id = ANY($1::uuid[])`, [createdApplicationIds]).catch(() => {});
    }
    if (createdFormId) {
      await query(`DELETE FROM website_enquiry_forms WHERE id = $1`, [createdFormId]).catch(() => {});
    }
    if (createdCategoryId) {
      await query(`DELETE FROM website_enquiry_categories WHERE id = $1`, [createdCategoryId]).catch(() => {});
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closePool();
  }
}

run().catch((err) => {
  console.error('❌ Prompt 7 integration test failed:', err);
  process.exit(1);
});
