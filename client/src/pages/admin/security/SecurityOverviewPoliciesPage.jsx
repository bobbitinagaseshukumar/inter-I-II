import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Users,
  Lock,
  KeyRound,
  AlertTriangle,
  Activity,
  CheckCircle2,
  Database,
  RefreshCw,
  FileCheck,
  Clock,
  Sliders,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const extract = (res) => res?.data?.data ?? res?.data ?? null;

export default function SecurityOverviewPoliciesPage({ mode = 'overview' }) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);
  const [overview, setOverview] = useState(null);
  const [policies, setPolicies] = useState([]);
  const [rbacAudit, setRbacAudit] = useState(null);
  const [mfaData, setMfaData] = useState(null);
  const [totpEnroll, setTotpEnroll] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [configHistory, setConfigHistory] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (['overview', 'dashboard', 'users', 'authentication', 'settings'].includes(mode)) {
        const [ovRes, polRes] = await Promise.all([
          apiClient.get('/admin/security/overview', { params: { days } }),
          apiClient.get('/admin/security/policies'),
        ]);
        setOverview(extract(ovRes));
        setPolicies(extract(polRes) || []);
      }
      if (['policies', 'password-policies', 'compliance'].includes(mode)) {
        const res = await apiClient.get('/admin/security/policies');
        setPolicies(extract(res) || []);
      }
      if (['rbac-audit', 'users'].includes(mode)) {
        const res = await apiClient.get('/admin/security/rbac-audit');
        setRbacAudit(extract(res));
      }
      if (mode === 'mfa' || mode === 'authentication') {
        const res = await apiClient.get('/admin/security/mfa');
        setMfaData(extract(res));
      }
      if (mode === 'config-history') {
        const res = await apiClient.get('/admin/security/audit-chain');
        setConfigHistory(extract(res)?.configHistory || []);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load security telemetry');
    } finally {
      setLoading(false);
    }
  }, [mode, days, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTogglePolicyEnforced = async (pol) => {
    try {
      await apiClient.put(`/admin/security/policies/${pol.id}`, {
        is_enforced: !pol.is_enforced,
        change_reason: `Toggled enforcement to ${!pol.is_enforced}`,
      });
      toast.success(`Policy "${pol.title}" updated and audited`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update security policy');
    }
  };

  const handleBeginTotp = async () => {
    try {
      const res = await apiClient.post('/security/me/mfa/totp/enroll');
      setTotpEnroll(extract(res));
      toast.info('Authenticator secret generated. Enter 6-digit code to activate.');
    } catch {
      toast.error('Failed to initialize TOTP setup');
    }
  };

  const handleVerifyTotp = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/security/me/mfa/totp/verify', { code: totpCode });
      toast.success('Authenticator TOTP MFA activated cleanly');
      setTotpEnroll(null);
      setTotpCode('');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Invalid verification code');
    }
  };

  const handleGenerateRecoveryCodes = async () => {
    try {
      const res = await apiClient.post('/security/me/mfa/recovery-codes');
      setRecoveryCodes(extract(res)?.recoveryCodes || []);
      toast.success('Single-use recovery codes generated (hashed in DB)');
    } catch {
      toast.error('Failed to generate recovery codes');
    }
  };

  const handleAdminResetMfa = async (userId) => {
    try {
      await apiClient.post(`/admin/security/users/${userId}/mfa-reset`);
      toast.success('User MFA reset and audited cleanly');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to reset MFA');
    }
  };

  const m = overview?.metrics || {};

  return (
    <PageTransition>
      <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-6 h-6 text-blue-600" />
              {mode === 'policies'
                ? 'Centralized Security Policies'
                : mode === 'rbac-audit'
                  ? 'Role & Permission Security Audit'
                  : mode === 'mfa'
                    ? 'Multi-Factor Authentication & Recovery Codes'
                    : mode === 'password-policies'
                      ? 'Password & Credential Policies'
                      : mode === 'compliance'
                        ? 'Compliance & Security Policy Documents'
                        : mode === 'config-history'
                          ? 'Security Configuration Revision History'
                          : 'Enterprise Security Command Overview'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Live database telemetry, enforced security rules, RBAC verification, and cryptographic MFA controls.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {['overview', 'dashboard'].includes(mode) && (
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
              >
                <option value={7}>Last 7 Days</option>
                <option value={30}>Last 30 Days</option>
                <option value={90}>Last 90 Days</option>
              </select>
            )}
            <button
              type="button"
              onClick={loadData}
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              aria-label="Refresh security data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {['overview', 'dashboard', 'users', 'authentication', 'settings'].includes(mode) && overview && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Active Users', val: m.activeUsers ?? 0, to: '/admin/security/rbac-audit', icon: Users, tone: 'bg-blue-50 text-blue-600' },
                { label: 'Locked Accounts', val: m.lockedAccounts ?? 0, to: '/admin/security/failed-logins', icon: Lock, tone: 'bg-amber-50 text-amber-600' },
                { label: 'Failed Logins', val: m.failedLoginAttempts ?? 0, to: '/admin/security/failed-logins', icon: AlertTriangle, tone: 'bg-rose-50 text-rose-600' },
                { label: 'Active Sessions', val: m.activeSessions ?? 0, to: '/admin/security/sessions', icon: Activity, tone: 'bg-emerald-50 text-emerald-600' },
                { label: 'Users Without MFA', val: m.usersWithoutMfa ?? 0, to: '/admin/security/mfa', icon: KeyRound, tone: 'bg-indigo-50 text-indigo-600' },
                { label: 'Open Incidents', val: m.openIncidents ?? 0, to: '/admin/security/incidents', icon: AlertTriangle, tone: 'bg-rose-50 text-rose-600' },
                { label: 'Open Vulnerabilities', val: m.openVulnerabilities ?? 0, to: '/admin/security/vulnerabilities', icon: Shield, tone: 'bg-orange-50 text-orange-600' },
                { label: 'Privileged Accounts', val: m.privilegedAccounts ?? 0, to: '/admin/security/rbac-audit', icon: Lock, tone: 'bg-purple-50 text-purple-600' },
              ].map((k) => (
                <Link key={k.label} to={k.to} className="bg-white rounded-xl border border-slate-200 p-4 hover:border-blue-300">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">{k.label}</span>
                    <span className={`p-2 rounded-lg ${k.tone}`}>
                      <k.icon className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900 mt-2">{k.val}</p>
                </Link>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 text-xs space-y-1.5">
                <p className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-blue-600" /> Backup & Restore Readiness
                </p>
                <p className="text-slate-600">
                  Last Verified Backup: <strong>{overview.lastVerifiedBackup?.backup_ref || 'None verified yet'}</strong>
                </p>
                <p className="text-slate-600">
                  Last Successful Restore Test: <strong>{overview.lastSuccessfulRestoreTest?.finished_at ? new Date(overview.lastSuccessfulRestoreTest.finished_at).toLocaleString() : 'Not executed yet'}</strong>
                </p>
                <Link to="/admin/security/restore-testing" className="text-blue-600 font-semibold hover:underline inline-block pt-1">
                  Open Backup Verification & Isolated Restore Testing →
                </Link>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 text-xs space-y-1.5">
                <p className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-blue-600" /> Telemetry Alerts & Revocations
                </p>
                <p className="text-slate-600">Suspended Accounts: <strong>{m.suspendedAccounts ?? 0}</strong> · Revoked Sessions (7d): <strong>{m.recentlyRevokedSessions ?? 0}</strong></p>
                <p className="text-slate-600">Suspicious Events: <strong>{m.suspiciousLoginEvents ?? 0}</strong> · Unauthorized API Attempts: <strong>{m.unauthorizedApiAttempts ?? 0}</strong></p>
                <p className="text-slate-600">Integration Warnings: <strong>{m.integrationWarnings ?? 0}</strong> · Permission Changes: <strong>{m.recentPermissionChanges ?? 0}</strong></p>
              </div>
            </div>
          </>
        )}

        {['policies', 'password-policies', 'compliance', 'settings'].includes(mode) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {policies.map((pol) => (
              <div key={pol.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">{pol.category}</span>
                    <h3 className="font-bold text-sm text-slate-900 mt-1">{pol.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{pol.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePolicyEnforced(pol)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                      pol.is_enforced ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {pol.is_enforced ? 'Enforced' : 'Advisory'}
                  </button>
                </div>
                <pre className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-[11px] text-slate-700 overflow-x-auto">
                  {JSON.stringify(pol.rules_json, null, 2)}
                </pre>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Owner: {pol.owner_name} · v{pol.version_number}</span>
                  <span>Effective: {new Date(pol.effective_date).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {['rbac-audit', 'users'].includes(mode) && rbacAudit && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                ['Users Missing Assignments', rbacAudit.usersWithoutRoleAssignments?.length || 0],
                ['Inactive Users With Active Roles', rbacAudit.inactiveUsersWithActiveRoles?.length || 0],
                ['Multiple-Role Accounts', rbacAudit.multiRoleUsers?.length || 0],
                ['Expiring Roles (14d)', rbacAudit.expiringTemporaryRoles?.length || 0],
              ].map(([label, val]) => (
                <div key={label} className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{val}</p>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <div className="p-3.5 border-b border-slate-100 text-xs font-bold text-slate-800">
                Privileged Accounts & Role Permission Matrix Summary
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-3">Role</th>
                    <th className="p-3">Permission Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(rbacAudit.rolePermissionMatrixSummary || []).map((r) => (
                    <tr key={r.role_name}>
                      <td className="p-3 font-semibold uppercase">{r.role_name}</td>
                      <td className="p-3">{r.permission_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(mode === 'mfa' || mode === 'authentication') && mfaData && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {Object.entries(mfaData.capabilities || {}).map(([k, cap]) => (
                <div key={k} className="bg-white rounded-xl border border-slate-200 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{k}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${cap.configured ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {cap.status}
                    </span>
                  </div>
                  {cap.limitation && <p className="text-amber-700 text-[11px] mt-1">{cap.limitation}</p>}
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 text-xs">
              <h3 className="font-bold text-sm text-slate-900">Your Authenticator TOTP & Single-Use Recovery Codes</h3>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={handleBeginTotp} className="px-3 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                  Enroll TOTP Authenticator
                </button>
                <button type="button" onClick={handleGenerateRecoveryCodes} className="px-3 py-2 rounded-lg border border-slate-200 font-semibold">
                  Generate Hashed Recovery Codes
                </button>
              </div>
              {totpEnroll && (
                <form onSubmit={handleVerifyTotp} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <p>Base32 Secret: <code className="font-mono font-bold">{totpEnroll.secret}</code></p>
                  <div className="flex gap-2">
                    <input
                      required
                      placeholder="Enter 6-digit TOTP code"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      className="px-3 py-1.5 border border-slate-200 rounded-lg"
                    />
                    <button type="submit" className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">
                      Verify & Activate
                    </button>
                  </div>
                </form>
              )}
              {recoveryCodes.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="font-bold text-amber-900">Save these single-use recovery codes now (only SHA-256 hashes are stored):</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2 font-mono font-bold">
                    {recoveryCodes.map((c) => <span key={c} className="px-2 py-1 bg-white rounded border">{c}</span>)}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-3">Account</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">MFA Status</th>
                    <th className="p-3">Method</th>
                    <th className="p-3 text-right">Admin Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(mfaData.accounts || []).slice(0, 30).map((acc) => (
                    <tr key={acc.id}>
                      <td className="p-3 font-medium">{acc.email}</td>
                      <td className="p-3 uppercase">{acc.role_name}</td>
                      <td className="p-3">
                        {acc.mfa_enabled ? (
                          <span className="text-emerald-700 font-bold inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Enabled</span>
                        ) : (
                          <span className="text-amber-700 font-semibold">Disabled</span>
                        )}
                      </td>
                      <td className="p-3 uppercase">{acc.mfa_method || 'none'}</td>
                      <td className="p-3 text-right">
                        {acc.mfa_enabled && (
                          <button type="button" onClick={() => handleAdminResetMfa(acc.id)} className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 font-semibold">
                            Reset MFA
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'config-history' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Key</th>
                  <th className="p-3">Actor</th>
                  <th className="p-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {configHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="p-3 text-slate-500">{new Date(h.created_at).toLocaleString()}</td>
                    <td className="p-3 uppercase font-semibold">{h.config_type}</td>
                    <td className="p-3 font-mono">{h.config_key}</td>
                    <td className="p-3">{h.changed_by_name}</td>
                    <td className="p-3 text-slate-600">{h.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
