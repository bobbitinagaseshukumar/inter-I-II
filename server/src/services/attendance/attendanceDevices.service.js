import crypto from 'crypto';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { invalidateAttendanceCaches } from './attendanceMaster.service.js';

const timeDiffMins = (actual, scheduled) => {
  if (!actual || !scheduled) return 0;
  const [ah, am] = String(actual).split(':').map(Number);
  const [sh, sm] = String(scheduled).split(':').map(Number);
  if (Number.isNaN(ah) || Number.isNaN(sh)) return 0;
  return (ah * 60 + (am || 0)) - (sh * 60 + (sm || 0));
};

export const AttendanceDevicesService = {
  async listDevices() {
    const [devRes, logsRes, evtStats] = await Promise.all([
      query(
        `SELECT d.id, d.device_code, d.device_name, d.device_type, d.branch_id, b.code AS branch_code, b.name AS branch_name,
                d.location, d.connection_method, d.endpoint_url, d.api_key_masked, d.is_active,
                d.last_heartbeat_at, d.last_sync_at, d.last_error, d.created_at, d.updated_at
         FROM attendance_devices d
         LEFT JOIN branches b ON b.id = d.branch_id
         ORDER BY d.created_at DESC`
      ),
      query(
        `SELECT l.*, d.device_code, d.device_name
         FROM attendance_device_sync_logs l
         JOIN attendance_devices d ON d.id = l.device_id
         ORDER BY l.created_at DESC LIMIT 80`
      ),
      query(
        `SELECT device_id,
                COUNT(*)::int AS total_events,
                COUNT(*) FILTER (WHERE sync_status = 'PROCESSED')::int AS processed_events,
                COUNT(*) FILTER (WHERE sync_status IN ('FAILED','UNMATCHED_PERSON'))::int AS error_events
         FROM attendance_device_events
         GROUP BY device_id`
      ),
    ]);
    const statsMap = new Map(evtStats.rows.map((r) => [r.device_id, r]));
    return {
      devices: devRes.rows.map((d) => ({ ...d, stats: statsMap.get(d.id) || { total_events: 0, processed_events: 0, error_events: 0 } })),
      syncLogs: logsRes.rows,
    };
  },

  async registerDevice(payload, actor) {
    const dup = (await query('SELECT id FROM attendance_devices WHERE UPPER(device_code) = UPPER($1) LIMIT 1', [payload.deviceCode])).rows[0];
    if (dup) throw ApiError.conflict(`Device code "${payload.deviceCode}" is already registered.`, 'DUPLICATE_DEVICE_CODE');

    const rawSecret = `DEV-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
    const apiKeyHash = crypto.createHash('sha256').update(rawSecret).digest('hex');
    const masked = `DEV-XXXX-${rawSecret.slice(-4)}`;

    const row = (
      await query(
        `INSERT INTO attendance_devices (
           device_code, device_name, device_type, branch_id, location, connection_method,
           endpoint_url, api_key_hash, api_key_masked, is_active, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING id, device_code, device_name, device_type, branch_id, location, connection_method, endpoint_url, api_key_masked, is_active, created_at`,
        [
          payload.deviceCode.trim(),
          payload.deviceName.trim(),
          payload.deviceType,
          payload.branchId || null,
          payload.location.trim(),
          payload.connectionMethod || 'webhook',
          payload.endpointUrl || null,
          apiKeyHash,
          masked,
          payload.isActive ?? true,
          actor?.id || null,
        ]
      )
    ).rows[0];

    await query(
      `INSERT INTO attendance_audit_logs (action, new_values, changed_by, reason)
       VALUES ('created', $1, $2, $3)`,
      [JSON.stringify({ entity: 'attendance_device', deviceCode: row.device_code }), actor?.id || null, `Registered biometric device ${row.device_name}`]
    ).catch(() => {});

    // Return masked metadata + one-time provisioning secret for hardware setup (never persisted in plaintext)
    return { ...row, provisioningSecretOnce: rawSecret };
  },

  async toggleDeviceStatus(deviceId, isActive, actor) {
    const row = (
      await query(
        `UPDATE attendance_devices SET is_active = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1
         RETURNING id, device_code, device_name, device_type, branch_id, location, connection_method, api_key_masked, is_active, last_sync_at, last_error`,
        [deviceId, Boolean(isActive)]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Biometric device not found', 'DEVICE_NOT_FOUND');

    await query(
      `INSERT INTO attendance_audit_logs (action, new_values, changed_by, reason)
       VALUES ('updated', $1, $2, $3)`,
      [JSON.stringify({ entity: 'attendance_device', deviceId, isActive: Boolean(isActive) }), actor?.id || null, `${isActive ? 'Activated' : 'Disabled'} biometric device ${row.device_code}`]
    ).catch(() => {});
    return row;
  },

  async _processSingleEvent(client, device, ev, policySettings, actorId) {
    // Check duplicate external_event_id per device cleanly
    const existingEv = (
      await client.query(
        'SELECT id, sync_status FROM attendance_device_events WHERE device_id = $1 AND external_event_id = $2 LIMIT 1',
        [device.id, ev.externalEventId]
      )
    ).rows[0];

    if (existingEv) {
      return { status: 'DUPLICATE_IGNORED', event: existingEv };
    }

    const ts = new Date(ev.eventTimestamp);
    if (Number.isNaN(ts.getTime())) {
      const badEv = (
        await client.query(
          `INSERT INTO attendance_device_events (device_id, external_event_id, person_type, person_identifier, event_timestamp, direction, sync_status, error_message, raw_payload)
           VALUES ($1,$2,$3,$4,CURRENT_TIMESTAMP,$5,'FAILED','Invalid event timestamp format',$6) RETURNING *`,
          [device.id, ev.externalEventId, ev.personType, ev.personIdentifier, ev.direction || 'IN', JSON.stringify(ev)]
        )
      ).rows[0];
      return { status: 'FAILED', event: badEv };
    }

    const attDate = ts.toISOString().slice(0, 10);
    const hhmm = ts.toISOString().slice(11, 16);

    if (ev.personType === 'faculty') {
      const fac = (
        await client.query(
          `SELECT fp.id,
                  (SELECT branch_id FROM faculty_branch_assignments WHERE faculty_id = fp.id AND is_active = TRUE LIMIT 1) AS branch_id
           FROM faculty_profiles fp WHERE UPPER(fp.employee_code) = UPPER($1) AND fp.is_deleted = FALSE LIMIT 1`,
          [ev.personIdentifier]
        )
      ).rows[0];
      if (!fac) {
        const unEv = (
          await client.query(
            `INSERT INTO attendance_device_events (device_id, external_event_id, person_type, person_identifier, event_timestamp, direction, sync_status, error_message, raw_payload)
             VALUES ($1,$2,'faculty',$3,$4,$5,'UNMATCHED_PERSON',$6,$7) RETURNING *`,
            [device.id, ev.externalEventId, ev.personIdentifier, ts, ev.direction || 'IN', `No active faculty with employee code "${ev.personIdentifier}"`, JSON.stringify(ev)]
          )
        ).rows[0];
        return { status: 'UNMATCHED_PERSON', event: unEv };
      }

      const shiftStart = String(policySettings.faculty_shift_start || '09:00').slice(0, 5);
      const grace = Number(policySettings.late_grace_minutes || 15);
      const delayMins = ev.direction === 'IN' ? Math.max(0, timeDiffMins(hhmm, shiftStart)) : 0;
      const isLate = ev.direction === 'IN' && delayMins > grace;
      const nextStatus = isLate ? 'Late' : 'Present';

      await client.query(
        `INSERT INTO faculty_attendance_events (faculty_id, attendance_date, event_type, server_timestamp, source, device_id, is_late, late_minutes, remarks, created_by)
         VALUES ($1,$2::date,'BIOMETRIC',$3,'biometric',$4,$5,$6,$7,$8)`,
        [fac.id, attDate, ts, device.id, isLate, delayMins, `Biometric ${ev.direction || 'IN'} via ${device.device_code}`, actorId]
      );

      await client.query(
        `INSERT INTO faculty_attendance (
           institution_id, faculty_id, branch_id, attendance_date, status, check_in_time, check_out_time, is_late, late_minutes, remarks, marked_by, updated_by
         ) VALUES (1,$1,$2,$3::date,$4,$5,$6,$7,$8,$9,$10,$10)
         ON CONFLICT (faculty_id, attendance_date) DO UPDATE SET
           check_in_time = COALESCE(faculty_attendance.check_in_time, EXCLUDED.check_in_time),
           check_out_time = COALESCE(EXCLUDED.check_out_time, faculty_attendance.check_out_time),
           status = CASE WHEN faculty_attendance.status = 'On Leave' THEN faculty_attendance.status ELSE EXCLUDED.status END,
           is_late = (faculty_attendance.is_late OR EXCLUDED.is_late),
           late_minutes = GREATEST(COALESCE(faculty_attendance.late_minutes, 0), EXCLUDED.late_minutes),
           updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP`,
        [
          fac.id,
          device.branch_id || fac.branch_id || null,
          attDate,
          nextStatus,
          ev.direction === 'IN' ? hhmm : null,
          ev.direction === 'OUT' ? hhmm : null,
          isLate,
          delayMins,
          `Biometric (${device.device_code})`,
          actorId,
        ]
      );

      const okEv = (
        await client.query(
          `INSERT INTO attendance_device_events (device_id, external_event_id, person_type, person_identifier, faculty_id, event_timestamp, direction, sync_status, raw_payload)
           VALUES ($1,$2,'faculty',$3,$4,$5,$6,'PROCESSED',$7) RETURNING *`,
          [device.id, ev.externalEventId, ev.personIdentifier, fac.id, ts, ev.direction || 'IN', JSON.stringify(ev)]
        )
      ).rows[0];
      return { status: 'PROCESSED', event: okEv };
    }

    // Student Biometric Punch
    const stu = (
      await client.query(
        `SELECT sp.id AS student_id, se.id AS enrollment_id, se.academic_year_id, se.branch_id, se.year_id, se.section_id
         FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
         WHERE (UPPER(sp.admission_number) = UPPER($1) OR UPPER(COALESCE(se.roll_number,'')) = UPPER($1))
           AND sp.is_deleted = FALSE
         ORDER BY se.created_at DESC NULLS LAST LIMIT 1`,
        [ev.personIdentifier]
      )
    ).rows[0];

    if (!stu || !stu.section_id || !stu.academic_year_id) {
      const unEv = (
        await client.query(
          `INSERT INTO attendance_device_events (device_id, external_event_id, person_type, person_identifier, event_timestamp, direction, sync_status, error_message, raw_payload)
           VALUES ($1,$2,'student',$3,$4,$5,'UNMATCHED_PERSON',$6,$7) RETURNING *`,
          [device.id, ev.externalEventId, ev.personIdentifier, ts, ev.direction || 'IN', `No active enrolled student matching "${ev.personIdentifier}"`, JSON.stringify(ev)]
        )
      ).rows[0];
      return { status: 'UNMATCHED_PERSON', event: unEv };
    }

    // Find or create daily biometric session safely
    let sess = (
      await client.query(
        `SELECT * FROM attendance_sessions
         WHERE academic_year_id = $1 AND section_id = $2 AND session_date = $3::date
           AND COALESCE(session_period, 0) = 0 AND LOWER(COALESCE(session_type,'daily')) = 'daily' LIMIT 1`,
        [stu.academic_year_id, stu.section_id, attDate]
      )
    ).rows[0];

    if (!sess) {
      sess = (
        await client.query(
          `INSERT INTO attendance_sessions (
             institution_id, academic_year_id, branch_id, year_id, section_id, session_date, session_type,
             attendance_mode, status, approval_status, submitted_by, submitted_at, approved_by, approved_at
           ) VALUES (1,$1,$2,$3,$4,$5::date,'daily','biometric','completed','APPROVED',$6,CURRENT_TIMESTAMP,$6,CURRENT_TIMESTAMP) RETURNING *`,
          [stu.academic_year_id, stu.branch_id, stu.year_id || 1, stu.section_id, attDate, actorId]
        )
      ).rows[0];
    }

    const grace = Number(policySettings.late_grace_minutes || 15);
    const delayMins = ev.direction === 'IN' ? Math.max(0, timeDiffMins(hhmm, '09:00')) : 0;
    const isLate = ev.direction === 'IN' && delayMins > grace;
    const stuStatus = isLate ? 'Late' : 'Present';

    await client.query(
      `INSERT INTO attendance_records (session_id, student_id, enrollment_id, status, arrival_time, departure_time, is_late, late_minutes, marked_by, updated_by, marked_at, remarks)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9,CURRENT_TIMESTAMP,$10)
       ON CONFLICT (session_id, student_id) DO UPDATE SET
         arrival_time = COALESCE(attendance_records.arrival_time, EXCLUDED.arrival_time),
         departure_time = COALESCE(EXCLUDED.departure_time, attendance_records.departure_time),
         status = CASE WHEN attendance_records.status = 'On Leave' THEN attendance_records.status ELSE EXCLUDED.status END,
         is_late = (attendance_records.is_late OR EXCLUDED.is_late),
         late_minutes = GREATEST(COALESCE(attendance_records.late_minutes, 0), EXCLUDED.late_minutes),
         updated_at = CURRENT_TIMESTAMP`,
      [sess.id, stu.student_id, stu.enrollment_id, stuStatus, ev.direction === 'IN' ? hhmm : null, ev.direction === 'OUT' ? hhmm : null, isLate, delayMins, actorId, `Biometric ${ev.direction || 'IN'} (${device.device_code})`]
    );

    const okEv = (
      await client.query(
        `INSERT INTO attendance_device_events (device_id, external_event_id, person_type, person_identifier, student_id, event_timestamp, direction, sync_status, raw_payload)
         VALUES ($1,$2,'student',$3,$4,$5,$6,'PROCESSED',$7) RETURNING *`,
        [device.id, ev.externalEventId, ev.personIdentifier, stu.student_id, ts, ev.direction || 'IN', JSON.stringify(ev)]
      )
    ).rows[0];
    return { status: 'PROCESSED', event: okEv };
  },

  async ingestDeviceEvents(deviceId, payload, actor) {
    return withTransaction(async (client) => {
      const dev = (await client.query('SELECT * FROM attendance_devices WHERE id = $1 LIMIT 1', [deviceId])).rows[0];
      if (!dev) throw ApiError.notFound('Biometric device not found', 'DEVICE_NOT_FOUND');
      if (!dev.is_active) throw ApiError.conflict(`Biometric device "${dev.device_name}" is disabled and cannot ingest events.`, 'DEVICE_DISABLED');

      const [polRes, setRes] = await Promise.all([
        client.query('SELECT late_grace_minutes FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1'),
        client.query('SELECT faculty_shift_start FROM attendance_settings WHERE institution_id = 1 LIMIT 1'),
      ]);
      const policySettings = { ...(polRes.rows[0] || {}), ...(setRes.rows[0] || {}) };

      let processedCount = 0;
      let duplicateCount = 0;
      let failedCount = 0;
      const results = [];

      for (const ev of payload.events) {
        const res = await this._processSingleEvent(client, dev, ev, policySettings, actor?.id || null);
        results.push(res);
        if (res.status === 'PROCESSED') processedCount++;
        else if (res.status === 'DUPLICATE_IGNORED') duplicateCount++;
        else failedCount++;
      }

      const log = (
        await client.query(
          `INSERT INTO attendance_device_sync_logs (device_id, sync_type, total_received, processed_count, duplicate_count, failed_count, status, error_summary, triggered_by)
           VALUES ($1,'PUSH_BATCH',$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
          [
            dev.id,
            payload.events.length,
            processedCount,
            duplicateCount,
            failedCount,
            failedCount > 0 && processedCount === 0 ? 'FAILED' : failedCount > 0 ? 'PARTIAL' : 'SUCCESS',
            failedCount > 0 ? `${failedCount} unmatched or invalid event(s)` : null,
            actor?.id || null,
          ]
        )
      ).rows[0];

      await client.query(
        `UPDATE attendance_devices
         SET last_heartbeat_at = CURRENT_TIMESTAMP, last_sync_at = CURRENT_TIMESTAMP,
             last_error = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [dev.id, failedCount > 0 ? `${failedCount} failed event(s) in latest sync` : null]
      );

      invalidateAttendanceCaches();
      return { syncLog: log, processedCount, duplicateCount, failedCount, results };
    });
  },

  async listDeviceEvents({ deviceId = null, syncStatus = null } = {}) {
    return (
      await query(
        `SELECT e.*, d.device_code, d.device_name,
                TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name
         FROM attendance_device_events e
         JOIN attendance_devices d ON d.id = e.device_id
         LEFT JOIN student_profiles sp ON sp.id = e.student_id
         LEFT JOIN faculty_profiles fp ON fp.id = e.faculty_id
         WHERE ($1::uuid IS NULL OR e.device_id = $1)
           AND ($2::text IS NULL OR e.sync_status = $2)
         ORDER BY e.event_timestamp DESC LIMIT 200`,
        [deviceId || null, syncStatus || null]
      )
    ).rows;
  },

  async retryFailedEvent(eventId, actor) {
    return withTransaction(async (client) => {
      const evRow = (await client.query('SELECT * FROM attendance_device_events WHERE id = $1 LIMIT 1', [eventId])).rows[0];
      if (!evRow) throw ApiError.notFound('Biometric device event not found', 'EVENT_NOT_FOUND');
      if (evRow.sync_status === 'PROCESSED') return evRow;

      const dev = (await client.query('SELECT * FROM attendance_devices WHERE id = $1 LIMIT 1', [evRow.device_id])).rows[0];
      if (!dev) throw ApiError.notFound('Biometric device not found', 'DEVICE_NOT_FOUND');

      await client.query('DELETE FROM attendance_device_events WHERE id = $1', [eventId]);
      const [polRes, setRes] = await Promise.all([
        client.query('SELECT late_grace_minutes FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1'),
        client.query('SELECT faculty_shift_start FROM attendance_settings WHERE institution_id = 1 LIMIT 1'),
      ]);
      const res = await this._processSingleEvent(
        client,
        dev,
        {
          externalEventId: evRow.external_event_id,
          personType: evRow.person_type,
          personIdentifier: evRow.person_identifier,
          eventTimestamp: evRow.event_timestamp.toISOString(),
          direction: evRow.direction,
        },
        { ...(polRes.rows[0] || {}), ...(setRes.rows[0] || {}) },
        actor?.id || null
      );

      await client.query('UPDATE attendance_device_events SET retry_count = $2 WHERE id = $1', [res.event.id, Number(evRow.retry_count || 0) + 1]);
      invalidateAttendanceCaches();
      return { ...res.event, retry_count: Number(evRow.retry_count || 0) + 1 };
    });
  },
};
