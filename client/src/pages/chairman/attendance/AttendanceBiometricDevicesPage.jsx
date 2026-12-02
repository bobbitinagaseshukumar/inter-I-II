import React, { useState, useEffect, useCallback } from 'react';
import { Cpu, ShieldCheck, RefreshCw, Plus, CheckCircle2, XCircle, Radio } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function AttendanceBiometricDevicesPage({ mode = 'biometric' }) {
  const toast = useToast();
  const [devices, setDevices] = useState([]);
  const [syncLogs, setSyncLogs] = useState([]);
  const [events, setEvents] = useState([]);
  const [branches, setBranches] = useState([]);
  const [createdSecret, setCreatedSecret] = useState(null);

  const [devForm, setDevForm] = useState({
    deviceCode: '',
    deviceName: '',
    deviceType: 'fingerprint',
    branchId: '',
    location: '',
    connectionMethod: 'webhook',
    endpointUrl: '',
  });

  const [ingestForm, setIngestForm] = useState({
    deviceId: '',
    externalEventId: `BIO-${Date.now()}`,
    personType: 'faculty',
    personIdentifier: '',
    eventTimestamp: new Date().toISOString().slice(0, 16),
    direction: 'IN',
  });

  const loadAll = useCallback(async () => {
    try {
      const [refRes, devRes, evRes] = await Promise.all([
        apiClient.get('/attendance/v2/reference-options'),
        apiClient.get('/attendance/v2/devices'),
        apiClient.get('/attendance/v2/device-events'),
      ]);
      const rData = refRes.data?.data || {};
      const dData = devRes.data?.data || {};
      setBranches(rData.branches || []);
      setDevices(dData.devices || []);
      setSyncLogs(dData.syncLogs || []);
      setEvents(evRes.data?.data || []);
      if (!ingestForm.deviceId && dData.devices?.[0]?.id) {
        setIngestForm((p) => ({ ...p, deviceId: dData.devices[0].id }));
      }
    } catch {
      toast.error('Failed to load biometric device integration status');
    }
  }, [ingestForm.deviceId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const registerDevice = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/attendance/v2/devices', {
        ...devForm,
        branchId: devForm.branchId ? Number(devForm.branchId) : null,
      });
      setCreatedSecret(res.data?.data || null);
      toast.success('Biometric device registered cleanly');
      setDevForm({ deviceCode: '', deviceName: '', deviceType: 'fingerprint', branchId: '', location: '', connectionMethod: 'webhook', endpointUrl: '' });
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Device registration failed');
    }
  };

  const toggleStatus = async (dev) => {
    try {
      await apiClient.patch(`/attendance/v2/devices/${dev.id}/status`, { isActive: !dev.is_active });
      toast.success(`Device ${dev.device_code} ${dev.is_active ? 'disabled' : 'activated'}`);
      loadAll();
    } catch {
      toast.error('Failed to update device status');
    }
  };

  const pushTestEvent = async (e) => {
    e.preventDefault();
    if (!ingestForm.deviceId) return toast.error('Register and select an active device first');
    try {
      const res = await apiClient.post(`/attendance/v2/devices/${ingestForm.deviceId}/ingest`, {
        events: [
          {
            externalEventId: ingestForm.externalEventId,
            personType: ingestForm.personType,
            personIdentifier: ingestForm.personIdentifier,
            eventTimestamp: new Date(ingestForm.eventTimestamp).toISOString(),
            direction: ingestForm.direction,
          },
        ],
      });
      const d = res.data?.data || {};
      toast.success(`Processed: ${d.processedCount || 0} • Duplicates Ignored: ${d.duplicateCount || 0} • Unmatched/Failed: ${d.failedCount || 0}`);
      setIngestForm((p) => ({ ...p, externalEventId: `BIO-${Date.now()}` }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Event ingest failed');
    }
  };

  const retryEvent = async (eventId) => {
    try {
      const res = await apiClient.post(`/attendance/v2/device-events/${eventId}/retry`);
      toast.success(`Event retry status: ${res.data?.data?.sync_status || 'Done'}`);
      loadAll();
    } catch {
      toast.error('Retry failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Hardware Readiness & Sync Gateway</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              {mode === 'devices' ? 'Biometric Attendance Device Management' : 'Biometric Integration & Live Punch Stream'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">Zero raw biometric templates stored. Events map student admission codes & faculty employee codes with automatic duplicate protection.</p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">
            <Radio className="w-3.5 h-3.5 text-emerald-600" /> {devices.filter((d) => d.is_active).length} Active Device Endpoint(s)
          </div>
        </div>

        {createdSecret?.provisioningSecretOnce && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs space-y-1">
            <div className="font-bold text-amber-950">One-Time Device API Secret Issued for {createdSecret.device_code} (Copy Now — Hashed on Server)</div>
            <div className="font-mono font-bold text-sm text-amber-900 select-all">{createdSecret.provisioningSecretOnce}</div>
          </div>
        )}

        {mode === 'devices' && (
          <form onSubmit={registerDevice} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><Plus className="w-4 h-4 text-blue-600" /> Register Biometric Terminal / Card Reader</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input value={devForm.deviceCode} onChange={(e) => setDevForm((p) => ({ ...p, deviceCode: e.target.value }))} placeholder="Device Code (e.g. GATE-01)" className="px-3 py-2 border border-slate-200 rounded-xl" required />
              <input value={devForm.deviceName} onChange={(e) => setDevForm((p) => ({ ...p, deviceName: e.target.value }))} placeholder="Device Name" className="px-3 py-2 border border-slate-200 rounded-xl" required />
              <select value={devForm.deviceType} onChange={(e) => setDevForm((p) => ({ ...p, deviceType: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="fingerprint">Fingerprint Terminal</option>
                <option value="rfid">RFID Card Terminal</option>
                <option value="face">Face Recognition Terminal</option>
                <option value="qr_kiosk">QR Kiosk</option>
                <option value="smart_card">Smart Card</option>
              </select>
              <input value={devForm.location} onChange={(e) => setDevForm((p) => ({ ...p, location: e.target.value }))} placeholder="Location (e.g. Main Gate)" className="px-3 py-2 border border-slate-200 rounded-xl" required />
              <select value={devForm.branchId} onChange={(e) => setDevForm((p) => ({ ...p, branchId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="">All / Central Campus</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
              <select value={devForm.connectionMethod} onChange={(e) => setDevForm((p) => ({ ...p, connectionMethod: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="webhook">HTTPS Webhook Push</option>
                <option value="push_api">REST Push API</option>
                <option value="agent_poll">Local Bridge Agent</option>
              </select>
              <input value={devForm.endpointUrl} onChange={(e) => setDevForm((p) => ({ ...p, endpointUrl: e.target.value }))} placeholder="Optional callback/terminal IP" className="px-3 py-2 border border-slate-200 rounded-xl lg:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Register Device Endpoint</button>
          </form>
        )}

        {mode === 'biometric' && (
          <form onSubmit={pushTestEvent} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><Cpu className="w-4 h-4 text-indigo-600" /> Ingest Standardized Biometric Punch Event (With Duplicate & Unmatched Guards)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <select value={ingestForm.deviceId} onChange={(e) => setIngestForm((p) => ({ ...p, deviceId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="">Select Registered Device...</option>
                {devices.filter((d) => d.is_active).map((d) => <option key={d.id} value={d.id}>{d.device_code} ({d.location})</option>)}
              </select>
              <select value={ingestForm.personType} onChange={(e) => setIngestForm((p) => ({ ...p, personType: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="faculty">Faculty (Employee Code)</option>
                <option value="student">Student (Admission / Roll No.)</option>
              </select>
              <input value={ingestForm.personIdentifier} onChange={(e) => setIngestForm((p) => ({ ...p, personIdentifier: e.target.value }))} placeholder="EMP / Admission Code" className="px-3 py-2 border border-slate-200 rounded-xl" required />
              <input value={ingestForm.externalEventId} onChange={(e) => setIngestForm((p) => ({ ...p, externalEventId: e.target.value }))} placeholder="External Event ID" className="px-3 py-2 border border-slate-200 rounded-xl" required />
              <input type="datetime-local" value={ingestForm.eventTimestamp} onChange={(e) => setIngestForm((p) => ({ ...p, eventTimestamp: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              <select value={ingestForm.direction} onChange={(e) => setIngestForm((p) => ({ ...p, direction: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="IN">IN (Check-In / Arrival)</option>
                <option value="OUT">OUT (Check-Out)</option>
              </select>
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">Process Biometric Event</button>
          </form>
        )}

        {/* Devices Table */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Registered Hardware Terminals ({devices.length})</h2>
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                <th className="py-2 pr-3">Device Code / Name</th>
                <th className="py-2 pr-3">Type / Location</th>
                <th className="py-2 pr-3">API Key</th>
                <th className="py-2 pr-3">Sync Health</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((d) => (
                <tr key={d.id} className="border-b border-slate-100">
                  <td className="py-2.5 pr-3 font-semibold">{d.device_code} — {d.device_name}</td>
                  <td className="py-2.5 pr-3">{d.device_type} • {d.location} {d.branch_code ? `(${d.branch_code})` : ''}</td>
                  <td className="py-2.5 pr-3 font-mono">{d.api_key_masked}</td>
                  <td className="py-2.5 pr-3">{d.last_sync_at ? new Date(d.last_sync_at).toLocaleString() : 'Never synced'} {d.last_error ? `• ${d.last_error}` : ''}</td>
                  <td className="py-2.5">
                    <button onClick={() => toggleStatus(d)} className={`px-2.5 py-1 rounded-lg font-semibold ${d.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {d.is_active ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                </tr>
              ))}
              {!devices.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No biometric devices registered yet. Use Device Management to register endpoints.</td></tr>}
            </tbody>
          </table>
        </div>

        {/* Device Events Table */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Recent Biometric Punch Events ({events.length})</h2>
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                <th className="py-2 pr-3">Event Time</th>
                <th className="py-2 pr-3">Device</th>
                <th className="py-2 pr-3">Identifier / Person</th>
                <th className="py-2 pr-3">Sync Status</th>
                <th className="py-2">Retry</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3">{new Date(ev.event_timestamp).toLocaleString()} ({ev.direction})</td>
                  <td className="py-2 pr-3">{ev.device_code}</td>
                  <td className="py-2 pr-3 font-semibold">{ev.person_identifier} {ev.student_name || ev.faculty_name ? `→ ${ev.student_name || ev.faculty_name}` : ''}</td>
                  <td className="py-2 pr-3 font-bold">{ev.sync_status} {ev.error_message ? `(${ev.error_message})` : ''}</td>
                  <td className="py-2">
                    {ev.sync_status !== 'PROCESSED' && (
                      <button onClick={() => retryEvent(ev.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold">
                        <RefreshCw className="w-3 h-3" /> Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!events.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No biometric punch events ingested yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </PageTransition>
  );
}
