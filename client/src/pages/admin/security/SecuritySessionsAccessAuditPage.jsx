import React, { useEffect, useState, useCallback } from 'react';
import { MonitorSmartphone, Lock, Eye, ShieldCheck, FileLock2, Trash2, CheckCircle2, RefreshCw } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const extract = (res) => res?.data?.data ?? res?.data ?? null;

export default function SecuritySessionsAccessAuditPage({ mode = 'sessions' }) {
  const toast = useToast();
  const [sessions, setSessions] = useState([]);
  const [events, setEvents] = useState([]);
  const [accessEvents, setAccessEvents] = useState([]);
  const [classifications, setClassifications] = useState([]);
  const [governance, setGovernance] = useState(null);
  const [auditChain, setAuditChain] = useState(null);
  const [retentionResult, setRetentionResult] = useState(null);
  const [files, setFiles] = useState([]);

  const loadData = useCallback(async () => {
    try {
      if (['sessions', 'devices'].includes(mode)) {
        const res = await apiClient.get('/admin/security/sessions', { params: { activeOnly: mode === 'sessions' } });
        setSessions(extract(res) || []);
      } else if (['login-activity', 'failed-logins', 'suspicious-activity'].includes(mode)) {
        const res = await apiClient.get('/admin/security/events', {
          params: { eventType: mode === 'failed-logins' ? 'LOGIN_FAILED' : undefined },
        });
        setEvents(extract(res) || []);
      } else if (mode === 'data-access') {
        const res = await apiClient.get('/admin/security/data-access');
        setAccessEvents(extract(res) || []);
      } else if (['data-protection', 'privacy', 'encryption', 'api-security', 'database-security'].includes(mode)) {
        const res = await apiClient.get('/admin/security/classifications');
        setClassifications(extract(res) || []);
      } else if (['exports', 'retention'].includes(mode)) {
        const [govRes, retRes] = await Promise.all([
          apiClient.get('/admin/security/governance'),
          mode === 'retention' ? apiClient.post('/admin/security/retention/run', { dryRun: true }) : Promise.resolve(null),
        ]);
        setGovernance(extract(govRes));
        if (retRes) setRetentionResult(extract(retRes));
      } else if (mode === 'file-security') {
        const res = await apiClient.get('/storage', { params: { limit: 40 } });
        setFiles(extract(res)?.records || extract(res) || []);
      } else if (mode === 'audit-logs') {
        const res = await apiClient.get('/admin/security/audit-chain');
        setAuditChain(extract(res));
      }
    } catch {
      toast.error('Failed to load security inspection records');
    }
  }, [mode, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRevokeSession = async (id) => {
    try {
      await apiClient.post(`/admin/security/sessions/${id}/revoke`);
      toast.success('Session invalidated cleanly in PostgreSQL');
      loadData();
    } catch {
      toast.error('Failed to revoke session');
    }
  };

  const handleRevokeAllUserSessions = async (userId) => {
    try {
      await apiClient.post(`/admin/security/users/${userId}/revoke-all-sessions`);
      toast.success('All active sessions and tokens revoked for user');
      loadData();
    } catch {
      toast.error('Failed to force logout user');
    }
  };

  const handleExecuteRetention = async () => {
    try {
      const res = await apiClient.post('/admin/security/retention/run', { dryRun: false });
      setRetentionResult(extract(res));
      toast.success('Safe transient token cleanup executed; protected historical records retained');
    } catch {
      toast.error('Retention execution failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 capitalize">
              {mode.replace(/-/g, ' ')}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Real session revocation, tamper-evident hash-chained audits, file signature checks, and confidential access logs.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {['sessions', 'devices'].includes(mode) && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">User / Role</th>
                  <th className="p-3">Device & IP</th>
                  <th className="p-3">Last Active</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="p-3">
                      <p className="font-semibold text-slate-900">{s.email}</p>
                      <p className="text-[11px] uppercase text-slate-500">{s.role_name}</p>
                    </td>
                    <td className="p-3">
                      <p className="inline-flex items-center gap-1"><MonitorSmartphone className="w-3.5 h-3.5 text-slate-400" /> {s.device_name || 'Web Client'}</p>
                      <p className="text-[11px] text-slate-400">{s.ip_address || '-'}</p>
                    </td>
                    <td className="p-3 text-slate-500">{new Date(s.last_active_at || s.created_at).toLocaleString()}</td>
                    <td className="p-3 uppercase font-bold">{s.is_revoked ? 'Revoked' : 'Active'}</td>
                    <td className="p-3 text-right space-x-2">
                      {!s.is_revoked && (
                        <>
                          <button type="button" onClick={() => handleRevokeSession(s.id)} className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 font-semibold">
                            Revoke
                          </button>
                          <button type="button" onClick={() => handleRevokeAllUserSessions(s.user_id)} className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-semibold">
                            Force Logout User
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {['login-activity', 'failed-logins', 'suspicious-activity'].includes(mode) && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">Event Type</th>
                  <th className="p-3">Account</th>
                  <th className="p-3">IP Address</th>
                  <th className="p-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((e) => (
                  <tr key={e.id}>
                    <td className="p-3 text-slate-500">{new Date(e.created_at).toLocaleString()}</td>
                    <td className="p-3 font-bold text-slate-800">{e.event_type}</td>
                    <td className="p-3">{e.email || 'Unidentified'}</td>
                    <td className="p-3">{e.ip_address || '-'}</td>
                    <td className="p-3 text-slate-500 max-w-sm truncate">{JSON.stringify(e.details || {})}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'data-access' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">Actor</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Resource</th>
                  <th className="p-3">Classification</th>
                  <th className="p-3">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accessEvents.map((a) => (
                  <tr key={a.id}>
                    <td className="p-3 text-slate-500">{new Date(a.created_at).toLocaleString()}</td>
                    <td className="p-3">{a.actor_email || a.actor_role || 'system'}</td>
                    <td className="p-3 font-semibold">{a.action}</td>
                    <td className="p-3">{a.resource_type} ({a.resource_id || '-'})</td>
                    <td className="p-3 uppercase">{a.classification}</td>
                    <td className={`p-3 font-bold uppercase ${a.result === 'denied' ? 'text-rose-600' : 'text-emerald-700'}`}>{a.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {['data-protection', 'privacy', 'encryption', 'api-security', 'database-security'].includes(mode) && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="font-bold text-slate-900 flex items-center gap-1.5"><Lock className="w-4 h-4 text-blue-600" /> In-Transit Encryption</p>
                <p className="text-slate-600 mt-1">HTTPS / TLS enforced on Vercel & Render edge; PostgreSQL SSL mode configured on backend pool.</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="font-bold text-slate-900 flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-blue-600" /> API Input & Header Security</p>
                <p className="text-slate-600 mt-1">Helmet CSP, CORS allowlist, 2MB payload caps, rate limiters, Zod schema validation, and sanitized production errors.</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="font-bold text-slate-900 flex items-center gap-1.5"><Eye className="w-4 h-4 text-blue-600" /> Field Masking & Secret Vault</p>
                <p className="text-slate-600 mt-1">Integration secrets are encrypted server-side and masked (`****`) in every administrative API response.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {classifications.map((c) => (
                <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-4 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">{c.display_name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold uppercase text-[10px]">{c.classification}</span>
                  </div>
                  <p className="text-slate-500">Retention: {c.retention_days} days · MFA/Exec Required: {c.requires_mfa_or_exec ? 'Yes' : 'No'}</p>
                  {c.masking_fields?.length > 0 && <p className="text-slate-600">Masked Fields: {c.masking_fields.join(', ')}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {['exports', 'retention'].includes(mode) && (
          <div className="space-y-4">
            {retentionResult && (
              <div className="bg-white rounded-xl border border-slate-200 p-4 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm text-slate-900">Safe Token Retention Evaluation</p>
                  <button type="button" onClick={handleExecuteRetention} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1">
                    <Trash2 className="w-3.5 h-3.5" /> Clean Expired Transient Tokens
                  </button>
                </div>
                <p className="text-slate-600">
                  Eligible Expired Sessions: <strong>{retentionResult.eligibleExpiredSessions}</strong> · Eligible Reset Tokens: <strong>{retentionResult.eligibleExpiredResetTokens}</strong>
                </p>
                <p className="text-emerald-700 font-semibold">Protected academic & financial tables untouched: {(retentionResult.protectedTablesUntouched || []).join(', ')}</p>
              </div>
            )}
            {governance?.jobs && (
              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <div className="p-3.5 border-b border-slate-100 text-xs font-bold text-slate-900">Data Export Governance Audit Log</div>
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-3">Category</th>
                      <th className="p-3">Requester</th>
                      <th className="p-3">Rows Exported</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {governance.jobs.map((j) => (
                      <tr key={j.id}>
                        <td className="p-3 font-semibold">{j.data_category}</td>
                        <td className="p-3">{j.requested_by_email || j.requested_by_role}</td>
                        <td className="p-3">{j.row_count}</td>
                        <td className="p-3 uppercase font-bold">{j.status}</td>
                        <td className="p-3 text-slate-500">{new Date(j.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {mode === 'file-security' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2 text-xs font-bold text-slate-900">
              <FileLock2 className="w-4 h-4 text-blue-600" /> Hardened File Storage, Magic-Byte Verification & Access Control
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">File Name</th>
                  <th className="p-3">MIME / Domain</th>
                  <th className="p-3">Signature Verified</th>
                  <th className="p-3">Scan Status</th>
                  <th className="p-3">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {files.map((f) => (
                  <tr key={f.id}>
                    <td className="p-3 font-semibold">{f.original_filename}</td>
                    <td className="p-3">{f.mime_type} ({f.domain})</td>
                    <td className="p-3">{f.signature_verified ? 'Verified' : 'Metadata Only'}</td>
                    <td className="p-3 uppercase">{f.scan_status}</td>
                    <td className="p-3 uppercase font-bold">{f.access_level}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'audit-logs' && auditChain && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <CheckCircle2 className={`w-4 h-4 ${auditChain.chain?.intact ? 'text-emerald-600' : 'text-rose-600'}`} />
                SHA-256 Tamper-Evident Audit Chain: {auditChain.chain?.checkedCount ?? 0} chained entries checked ({auditChain.chain?.intact ? 'Intact' : `${auditChain.chain?.brokenLinks} break(s)`})
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-3">Time</th>
                    <th className="p-3">Actor</th>
                    <th className="p-3">Action</th>
                    <th className="p-3">Module / Entity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(auditChain.logs || []).map((l) => (
                    <tr key={l.id}>
                      <td className="p-3 text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
                      <td className="p-3 font-semibold">{l.actor_name} ({l.actor_role})</td>
                      <td className="p-3 font-bold text-slate-800">{l.action}</td>
                      <td className="p-3">{l.module} / {l.entity_type}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
