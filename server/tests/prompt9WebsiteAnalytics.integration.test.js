/**
 * Prompt 9: Website Analytics, Visitor Insights, Page Performance,
 * Homepage Section Engagement, Conversion Funnel & Privacy Verification
 */

import http from 'http';
import assert from 'assert';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';

let server;
let baseUrl;

const req = async (method, urlPath, { token = null, body = null, headers: extraHeaders = {} } = {}) => {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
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
  return { status: res.status, headers: res.headers, json, text };
};

async function run() {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  console.log('\n=== Prompt 9 Website Analytics, Insights & Privacy Verification ===');

  const suffix = Date.now().toString(36);
  const sessId = `p9_sess_${suffix}`;
  const visitorHash = `p9_vis_${suffix}`;
  let createdEnquiryId = null;
  let createdCampaignId = null;
  let createdReportId = null;
  let origPrivacy = null;

  try {
    const usersRes = await query(`
      SELECT u.id, u.email, LOWER(r.name) AS role_name
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.is_active = TRUE AND COALESCE(u.is_deleted, FALSE) = FALSE
        AND LOWER(r.name) IN ('chairman', 'student', 'faculty')
    `);
    const chairman = usersRes.rows.find((u) => u.role_name === 'chairman');
    const student = usersRes.rows.find((u) => u.role_name === 'student');
    const faculty = usersRes.rows.find((u) => u.role_name === 'faculty');
    assert(chairman && student && faculty, 'Active Chairman, Student, and Faculty accounts required');

    const sign = (u, role) => jwt.sign({ userId: u.id, email: u.email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairmanToken = sign(chairman, 'chairman');
    const studentToken = sign(student, 'student');
    const facultyToken = sign(faculty, 'faculty');

    // Save original privacy state to restore cleanly at end
    const privRes = await req('GET', '/analytics/privacy', { token: chairmanToken });
    assert.strictEqual(privRes.status, 200);
    origPrivacy = privRes.json.data;

    // -----------------------------------------------------------------------
    // 1. Authorization & Privacy Security Gates
    // -----------------------------------------------------------------------
    assert.strictEqual((await req('GET', '/analytics/overview')).status, 401, 'Unauthenticated analytics must fail 401');
    assert.strictEqual((await req('GET', '/analytics/overview', { token: studentToken })).status, 403, 'Student blocked from analytics');
    assert.strictEqual((await req('GET', '/analytics/overview', { token: facultyToken })).status, 403, 'Faculty blocked from analytics');
    assert.strictEqual((await req('PATCH', '/analytics/privacy', { token: studentToken, body: { tracking_mode: 'disabled' } })).status, 403);

    // Disallowed PII keys MUST be rejected with 400 PII_REJECTED
    const piiReject = await req('POST', '/public/analytics/events', {
      body: {
        events: [
          {
            event_type: 'page_view',
            anonymous_session_id: sessId,
            route_path: '/',
            telemetry_data: { email: 'leak@example.com' },
          },
        ],
      },
    });
    assert.strictEqual(piiReject.status, 400, 'PII keys in analytics payload must be rejected');

    // Batch limit (>25 events) rejected
    const batchTooBig = await req('POST', '/public/analytics/events', {
      body: { events: Array.from({ length: 26 }, (_, i) => ({ event_type: 'page_view', anonymous_session_id: sessId, route_path: `/p-${i}` })) },
    });
    assert.strictEqual(batchTooBig.status, 400, 'Batch >25 events must be rejected');

    // -----------------------------------------------------------------------
    // 2. Consent Enforcement & Tracking Disabled Resilience
    // -----------------------------------------------------------------------
    // Non-essential section_impression under consent_required with essential_only must be skipped!
    const consentSkip = await req('POST', '/public/analytics/events', {
      body: {
        events: [
          {
            client_event_id: `skip_${suffix}`,
            event_type: 'section_impression',
            anonymous_session_id: sessId,
            section_key: 'principal_message',
            route_path: '/',
            consent_state: 'essential_only',
          },
        ],
      },
    });
    assert.strictEqual(consentSkip.status, 200);
    assert.strictEqual(consentSkip.json.data.accepted, 0, 'Non-essential event skipped without user consent');

    // Tracking Disabled Mode: zero DB writes & public pages continue working normally
    await req('PATCH', '/analytics/privacy', { token: chairmanToken, body: { tracking_mode: 'disabled', retention_days: 365 } });
    const disRes = await req('POST', '/public/analytics/events', {
      body: { events: [{ client_event_id: `dis_${suffix}`, event_type: 'page_view', anonymous_session_id: sessId, route_path: '/' }] },
    });
    assert.strictEqual(disRes.status, 200);
    assert.strictEqual(disRes.json.data.accepted, 0, 'Disabled tracking rejects recording gracefully without breaking site');
    assert.strictEqual((await req('GET', '/public/pages/about')).status, 200, 'Public site unaffected when analytics disabled');

    // Restore consent_required mode
    await req('PATCH', '/analytics/privacy', { token: chairmanToken, body: { tracking_mode: 'consent_required', retention_days: 365 } });

    // -----------------------------------------------------------------------
    // 3. Create UTM Campaign + Simulate Real Visitor Journey + Enquiry Attribution
    // -----------------------------------------------------------------------
    const campKey = `p9_camp_${suffix}`;
    const campCreate = await req('POST', '/analytics/campaigns', {
      token: chairmanToken,
      body: {
        campaign_name: `Prompt 9 Campaign ${suffix}`,
        campaign_source: 'instagram',
        campaign_medium: 'reel',
        campaign_identifier: campKey,
        destination_url: '/admissions',
      },
    });
    assert.strictEqual(campCreate.status, 200, 'UTM campaign created');
    createdCampaignId = campCreate.json.data.id;

    const batchPayload = {
      events: [
        {
          client_event_id: `pv_home_${suffix}`,
          event_type: 'page_view',
          anonymous_session_id: sessId,
          visitor_hash: visitorHash,
          is_returning: false,
          route_path: '/',
          consent_state: 'accepted',
          campaign_metadata: { utm_source: 'instagram', utm_medium: 'reel', utm_campaign: campKey },
        },
        {
          client_event_id: `sec_imp_${suffix}`,
          event_type: 'section_impression',
          anonymous_session_id: sessId,
          section_key: 'principal_message',
          route_path: '/',
          consent_state: 'accepted',
        },
        {
          client_event_id: `sec_clk_${suffix}`,
          event_type: 'section_click',
          anonymous_session_id: sessId,
          section_key: 'principal_message',
          route_path: '/',
          consent_state: 'accepted',
        },
        {
          client_event_id: `pv_acad_${suffix}`,
          event_type: 'page_view',
          anonymous_session_id: sessId,
          route_path: '/academics',
          prev_route_path: '/',
          engagement_duration_ms: 14000,
          consent_state: 'accepted',
        },
        {
          client_event_id: `pv_adm_${suffix}`,
          event_type: 'page_view',
          anonymous_session_id: sessId,
          route_path: '/admissions',
          prev_route_path: '/academics',
          consent_state: 'accepted',
        },
        {
          client_event_id: `fv_adm_${suffix}`,
          event_type: 'form_view',
          anonymous_session_id: sessId,
          route_path: '/admissions',
          source_record_id: 'admission_enquiry',
          consent_state: 'accepted',
        },
        {
          client_event_id: `fs_adm_${suffix}`,
          event_type: 'form_start',
          anonymous_session_id: sessId,
          route_path: '/admissions',
          source_record_id: 'admission_enquiry',
          consent_state: 'accepted',
        },
        {
          client_event_id: `fsub_adm_${suffix}`,
          event_type: 'form_submit',
          anonymous_session_id: sessId,
          route_path: '/admissions',
          source_record_id: 'admission_enquiry',
          consent_state: 'accepted',
        },
        {
          client_event_id: `news_v_${suffix}`,
          event_type: 'news_view',
          anonymous_session_id: sessId,
          route_path: '/news/test-article',
          source_record_id: 'test-article',
          consent_state: 'accepted',
        },
        {
          client_event_id: `dl_clk_${suffix}`,
          event_type: 'download_click',
          anonymous_session_id: sessId,
          route_path: '/downloads',
          source_record_id: 'prospectus-2026',
          consent_state: 'accepted',
        },
        {
          client_event_id: `dl_cmp_${suffix}`,
          event_type: 'download_complete',
          anonymous_session_id: sessId,
          route_path: '/downloads',
          source_record_id: 'prospectus-2026',
          consent_state: 'accepted',
        },
        {
          client_event_id: `wv_${suffix}`,
          event_type: 'web_vital',
          anonymous_session_id: sessId,
          route_path: '/',
          telemetry_data: { lcp_ms: 1120, cls: 0.02, load_ms: 680 },
          consent_state: 'accepted',
        },
      ],
    };

    const ingestRes = await req('POST', '/public/analytics/events', {
      body: batchPayload,
      headers: { 'x-vercel-ip-country': 'IN', 'x-vercel-ip-country-region': 'TS', 'x-vercel-ip-city': 'Hyderabad' },
    });
    assert.strictEqual(ingestRes.status, 200);
    assert.strictEqual(ingestRes.json.data.accepted, 12, `All 12 valid consented events ingested, got ${ingestRes.json.data.accepted}`);

    // Idempotent duplicate check (sending exact same batch again inserts 0 new events)
    const dupIngest = await req('POST', '/public/analytics/events', { body: batchPayload });
    assert.strictEqual(dupIngest.status, 200);
    assert.strictEqual(dupIngest.json.data.accepted, 0, 'Duplicate client_event_id events must be ignored');

    // Submit real attributed enquiry through Prompt 7 Enquiry endpoint
    const enqRes = await req('POST', '/public/enquiries/submit', {
      body: {
        full_name: `Analytics Lead ${suffix}`,
        email: `p9lead-${suffix}@example.com`,
        phone: '9876540000',
        enquiry_type: 'admission',
        branch_interested: 'MPC',
        subject: `P9 Attribution Lead ${suffix}`,
        message: 'Testing conversion attribution cleanly.',
        source_page: '/admissions',
        form_key: 'admission_enquiry',
        consent: true,
        _attribution: { analytics_session_id: sessId, utm_source: 'instagram', utm_medium: 'reel', utm_campaign: campKey },
      },
    });
    assert.strictEqual(enqRes.status, 201, 'Real admission enquiry submitted');
    createdEnquiryId = enqRes.json.data.id;

    // -----------------------------------------------------------------------
    // 4. Verify Chairman Dashboards Show Real Calculated Numbers & Privacy
    // -----------------------------------------------------------------------
    const [ovToday, ovYest, rtRes, pagesRes, secRes, cnvRes, acqRes, perfRes, campsList] = await Promise.all([
      req('GET', '/analytics/overview?preset=today', { token: chairmanToken }),
      req('GET', '/analytics/overview?preset=yesterday', { token: chairmanToken }),
      req('GET', '/analytics/realtime', { token: chairmanToken }),
      req('GET', '/analytics/pages?preset=today', { token: chairmanToken }),
      req('GET', '/analytics/sections?preset=today', { token: chairmanToken }),
      req('GET', '/analytics/conversions?preset=today', { token: chairmanToken }),
      req('GET', '/analytics/acquisition?preset=today', { token: chairmanToken }),
      req('GET', '/analytics/performance?preset=today', { token: chairmanToken }),
      req('GET', '/analytics/campaigns?preset=today', { token: chairmanToken }),
    ]);

    assert.strictEqual(ovToday.status, 200);
    assert(ovToday.json.data.kpis.pageViews >= 3, 'Today pageViews reflects >=3 views');
    assert(ovToday.json.data.kpis.admissionEnquiries >= 1, 'Admission enquiry count reflected cleanly');
    assert(ovToday.json.data.kpis.downloadCompletes >= 1, 'Verified download reflected cleanly');

    // Date filter change verified (Yesterday has fewer/different counts than Today)
    assert.strictEqual(ovYest.status, 200);
    assert.strictEqual(ovYest.json.data.kpis.pageViews, 0, 'Yesterday filter returns 0 views cleanly');

    // Real-time activity must NOT leak visitor email/phone/name
    assert.strictEqual(rtRes.status, 200);
    assert(rtRes.json.data.activeSessions >= 1, 'Active pseudonymous session visible');
    assert(!rtRes.text.includes(`p9lead-${suffix}@example.com`), 'Realtime telemetry must NEVER expose visitor email');
    assert(!rtRes.text.includes('9876540000'), 'Realtime telemetry must NEVER expose visitor phone');

    // Pages & Sections
    assert.strictEqual(pagesRes.status, 200);
    const acadPageMetric = pagesRes.json.data.pages.find((p) => p.route_path === '/academics');
    assert(acadPageMetric && acadPageMetric.views >= 1, '/academics SPA transition view counted');

    assert.strictEqual(secRes.status, 200);
    const prinMetric = secRes.json.data.sections.find((s) => s.section_key === 'principal_message');
    assert(prinMetric && prinMetric.impressions >= 1 && prinMetric.clicks >= 1 && prinMetric.ctrPct > 0, 'Homepage section impressions, clicks & CTR accurate');

    // Conversion Funnel & Campaign Attribution
    assert.strictEqual(cnvRes.status, 200);
    assert(cnvRes.json.data.summary.form_views >= 1 && cnvRes.json.data.summary.enquiries_received >= 1);
    assert(!cnvRes.text.includes(`p9lead-${suffix}@example.com`), 'Conversion analytics must NEVER expose PII');

    const campMatch = campsList.json.data.find((c) => c.campaign_identifier === campKey);
    assert(campMatch && campMatch.sessions >= 1 && campMatch.enquiryConversions >= 1, 'UTM Campaign sessions & enquiry conversion attributed cleanly');

    // Coarse Geo & Transitions & Web Vitals
    assert(acqRes.json.data.geography.some((g) => g.city === 'Hyderabad' && g.country === 'IN'), 'Coarse geo aggregated');
    assert(acqRes.json.data.journeys.some((j) => j.from_path === '/' && j.to_path === '/academics'), 'Route journey recorded');
    assert(perfRes.json.data.realUserMeasurements.byPage.some((r) => r.route_path === '/' && Number(r.avg_lcp_ms) > 0), 'Web vitals stored accurately');

    // -----------------------------------------------------------------------
    // 5. Widget Customization, Saved Report, Daily Rollup & Authorized CSV Export
    // -----------------------------------------------------------------------
    const prefSave = await req('PUT', '/analytics/preferences', {
      token: chairmanToken,
      body: { widgets_layout: ['kpi_summary', 'enquiry_funnel'], default_date_preset: 'last_7_days' },
    });
    assert.strictEqual(prefSave.status, 200, 'Chairman dashboard preferences saved');

    const repSave = await req('POST', '/analytics/reports', {
      token: chairmanToken,
      body: { title: `P9 Report ${suffix}`, filters_json: { preset: 'today' } },
    });
    assert.strictEqual(repSave.status, 201, 'Custom analytics report saved');
    createdReportId = repSave.json.data.id;

    const rollupRes = await req('POST', '/analytics/rollup', { token: chairmanToken });
    assert.strictEqual(rollupRes.status, 200, 'Daily rollup executed cleanly');

    const csvRes = await req('GET', '/analytics/export/csv?preset=today&scope=sections', { token: chairmanToken });
    assert.strictEqual(csvRes.status, 200, 'Authorized CSV export succeeds');
    assert(csvRes.text.includes('"Section Key","Section Type"') && csvRes.text.includes('principal_message'));

    console.log('✓ All Prompt 9 analytics, section CTR, conversion funnel, consent, privacy, RUM & export checks PASSED!');
  } finally {
    if (origPrivacy) {
      await query(
        `UPDATE website_analytics_privacy_settings SET tracking_mode = $1, retention_days = $2 WHERE website_configuration_id = 'default'`,
        [origPrivacy.tracking_mode, origPrivacy.retention_days]
      ).catch(() => {});
    }
    await query(`DELETE FROM website_analytics_events WHERE anonymous_session_id = $1`, [sessId]).catch(() => {});
    await query(`DELETE FROM website_analytics_sessions WHERE anonymous_session_id = $1`, [sessId]).catch(() => {});
    await query(`DELETE FROM website_analytics_daily_aggregates WHERE aggregation_date = CURRENT_DATE`).catch(() => {});
    await query(`DELETE FROM dashboard_widget_preferences WHERE dashboard_key = 'website_analytics'`).catch(() => {});
    if (createdEnquiryId) {
      await query(`DELETE FROM notifications WHERE related_entity_type = 'website_contact_enquiry' AND related_entity_id = $1`, [String(createdEnquiryId)]).catch(() => {});
      await query(`DELETE FROM email_dispatch_logs WHERE related_entity_type = 'website_contact_enquiry' AND related_entity_id = $1`, [String(createdEnquiryId)]).catch(() => {});
      await query(`DELETE FROM website_contact_enquiries WHERE id = $1`, [createdEnquiryId]).catch(() => {});
    }
    if (createdCampaignId) {
      await query(`DELETE FROM website_analytics_campaigns WHERE id = $1`, [createdCampaignId]).catch(() => {});
    }
    if (createdReportId) {
      await query(`DELETE FROM dashboard_saved_reports WHERE id = $1`, [createdReportId]).catch(() => {});
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closePool();
  }
}

run().catch((err) => {
  console.error('❌ Prompt 9 integration test failed:', err);
  process.exit(1);
});
