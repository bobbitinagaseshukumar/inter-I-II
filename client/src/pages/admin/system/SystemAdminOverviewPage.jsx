import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  FileClock,
  GraduationCap,
  HardDrive,
  Lock,
  RefreshCw,
  Server,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../chairman/ChairmanShared';
import { formatDate } from '../../../components/fees/feeUtils';

export const SystemAdminOverviewPage = ({ mode = 'overview' }) => {
  const [data, setData] = useState(null);
  const [filterRole, setFilterRole] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'overview') {
        const res = await apiClient.get('/system-admin/overview', { params: filterRole ? { role: filterRole } : {} });
        setData(res?.data || null);
      } else if (mode === 'academic-config') {
        const res = await apiClient.get('/system-admin/academic-config');
        setData(res?.data || null);
      } else if (mode === 'organization') {
        const res = await apiClient.get('/system-admin/organization');
        setData(res?.data || null);
      } else if (mode === 'backup-recovery') {
        const res = await apiClient.get('/system-admin/backup-recovery');
        setData(res?.data || null);
      } else if (mode === 'audit-logs') {
        const res = await apiClient.get('/system-admin/audit-logs', { params: { action: search || undefined, limit: 120 } });
        setData(Array.isArray(res?.data) ? res.data : []);
      } else if (mode === 'configuration-history') {
        const res = await apiClient.get('/system-admin/configuration-history', { params: { limit: 100 } });
        setData(Array.isArray(res?.data) ? res.data : []);
      } else if (mode === 'system-health') {
        const res = await apiClient.get('/system-admin/system-health');
        setData(res?.data || null);
      } else if (mode === 'advanced') {
        const res = await apiClient.get('/system-admin/settings', { params: { category: 'application' } });
        setData(Array.isArray(res?.data) ? res.data : []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to load system administration data' });
    } finally {
      setLoading(false);
    }
  }, [mode, filterRole, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleAdvancedSetting = async (row, nextEnabled) => {
    const label = nextEnabled ? 'ENABLE' : 'DISABLE';
    if (!window.confirm(`Confirm ${label} for "${row.label}"? Affected modules: ${(row.dependent_modules || []).join(', ')}`)) return;
    try {
      await apiClient.put(`/system-admin/settings/${encodeURIComponent(row.key)}`, {
        valueJson: { ...(row.value_json || {}), enabled: nextEnabled },
        reason: `Toggled via Advanced Settings (${label})`,
      });
      setNotice({ type: 'success', message: `${row.label} updated and logged.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Failed to update setting' });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-20 bg-slate-200 rounded-2xl animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 bg-slate-100 rounded-2xl animate-pulse" />)}
        </div>
      </div>
    );
  }

  if (mode === 'overview') {
    const kpis = data?.kpis || {};
    const statLinks = [
      { label: 'Total User Accounts', value: kpis.totalUsers ?? 0, to: '/admin/system/users', tone: 'text-slate-900' },
      { label: 'Active Accounts', value: kpis.activeUsers ?? 0, to: '/admin/system/users?status=active', tone: 'text-emerald-700' },
      { label: 'Suspended / Inactive', value: kpis.inactiveOrSuspendedUsers ?? 0, to: '/admin/system/users?status=inactive', tone: 'text-amber-700' },
      { label: 'Locked Accounts', value: kpis.lockedUsers ?? 0, to: '/admin/system/users?status=locked', tone: 'text-rose-700' },
      { label: 'Pending Invitations', value: kpis.pendingInvitations ?? 0, to: '/admin/system/invitations', tone: 'text-blue-700' },
      { label: 'Users Without Roles', value: kpis.usersWithoutRoles ?? 0, to: '/admin/system/users?status=no_role', tone: 'text-amber-700' },
      { label: 'Multi-Role Users', value: kpis.multiRoleUsers ?? 0, to: '/admin/system/role-assignments', tone: 'text-indigo-700' },
      { label: 'Active Sessions', value: kpis.activeSessions ?? 0, to: '/admin/system/sessions', tone: 'text-slate-900' },
      { label: 'Recent Logins (7d)', value: kpis.recentLogins7d ?? 0, to: '/admin/system/sessions', tone: 'text-emerald-700' },
      { label: 'Failed Logins (7d)', value: kpis.failedLogins7d ?? 0, to: '/admin/system/security', tone: 'text-rose-700' },
      { label: 'Settings Changed (7d)', value: kpis.recentSettingsChanges7d ?? 0, to: '/admin/system/configuration-history', tone: 'text-blue-700' },
      { label: 'Enabled / Disabled Modules', value: `${kpis.enabledModules ?? 0} / ${kpis.disabledModules ?? 0}`, to: '/admin/system/features', tone: 'text-slate-900' },
    ];

    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="System Administration • Overview"
          title="System Administration Control Overview"
          subtitle="Live telemetry computed directly from PostgreSQL users, RBAC assignments, sessions, settings, integrations, and immutable audit logs."
          actions={
            <div className="flex items-center gap-2">
              <select value={filterRole} onChange={(e) => setFilterRole(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold">
                <option value="">All Roles</option>
                <option value="chairman">Chairman</option>
                <option value="principal">Principal</option>
                <option value="accountant">Accountant</option>
                <option value="faculty">Faculty</option>
                <option value="student">Student</option>
                <option value="parent">Parent</option>
              </select>
              <button type="button" onClick={loadData} className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>
          }
        />
        <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statLinks.map((card) => (
            <Link key={card.label} to={card.to} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs hover:border-blue-400 transition-colors">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{card.label}</div>
              <div className={`text-2xl font-extrabold mt-1 ${card.tone}`}>{card.value}</div>
              <div className="text-[11px] text-blue-600 mt-1 font-medium">Open filtered view →</div>
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Integration Provider Status</h2>
              <Link to="/admin/system/integrations" className="text-xs font-semibold text-blue-600">Manage Integrations →</Link>
            </div>
            <div className="divide-y divide-slate-100">
              {(data?.integrations || []).map((it) => (
                <div key={it.integration_key} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{it.provider_name}</div>
                    <div className="text-[11px] text-slate-500 uppercase">{it.category}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                    it.last_check_status === 'connected' ? 'bg-emerald-50 text-emerald-700' :
                    it.last_check_status === 'failed' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'
                  }`}>
                    {it.last_check_status.replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Recent Administrative Activity</h2>
              <Link to="/admin/system/audit-logs" className="text-xs font-semibold text-blue-600">Full Audit Trail →</Link>
            </div>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {(data?.recentAdminActivities || []).map((a) => (
                <div key={a.id} className="py-2.5 text-xs flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{a.action}</div>
                    <div className="text-[11px] text-slate-500">{a.actor_name} ({a.actor_role}) • {a.entity_type}</div>
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">{formatDate(a.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'academic-config') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="System Administration • Academic Configuration"
          title="Academic Master Structure Overview"
          subtitle="Connected directly to canonical Academic Years, Branches, Sections, Subjects, and Timetable rules (zero duplicate master tables)."
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500 font-semibold">Active Sections</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{data?.totalActiveSections ?? 0}</div>
            <Link to="/dashboard/chairman/sections" className="text-xs text-blue-600 font-semibold mt-2 inline-block">Manage Sections →</Link>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500 font-semibold">Active Subjects</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{data?.totalActiveSubjects ?? 0}</div>
            <Link to="/dashboard/chairman/academics/subjects" className="text-xs text-blue-600 font-semibold mt-2 inline-block">Manage Subjects →</Link>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500 font-semibold">Timetable Periods</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{data?.totalTimetablePeriods ?? 0}</div>
            <Link to="/dashboard/chairman/timetables/periods" className="text-xs text-blue-600 font-semibold mt-2 inline-block">Configure Timetables →</Link>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Academic Years & Branches</h2>
            <Link to="/dashboard/chairman/academic-years" className="text-xs font-semibold text-blue-600">Open Academic Year Manager →</Link>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Academic Year</th><th className="px-4 py-3">Window</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.academicYears || []).map((y) => (
                <tr key={y.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{y.name}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(y.start_date)} — {formatDate(y.end_date)}</td>
                  <td className="px-4 py-3">{y.is_current ? <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">CURRENT</span> : 'Archived/Inactive'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'organization') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="System Administration • Organization Structure"
          title="Departments, Heads & Designations Hierarchy"
          subtitle="Unified view of canonical HR & Faculty departments, reporting heads, and active staff counts."
        />
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Department</th><th className="px-4 py-3">Department Head</th><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Employees</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.departments || []).map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{d.name}</td>
                  <td className="px-4 py-3 text-slate-600">{d.head_faculty_name || 'Unassigned'}</td>
                  <td className="px-4 py-3 font-semibold">{d.faculty_count}</td>
                  <td className="px-4 py-3 font-semibold">{d.employee_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'backup-recovery') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="System Administration • Infrastructure"
          title="Backup & Recovery Governance"
          subtitle="Verified infrastructure snapshot capabilities — zero unverified restore promises."
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><Database className="w-4 h-4 text-blue-600" /> Database Provider</div>
            <div><span className="font-semibold">Provider:</span> {data?.databaseProvider?.provider}</div>
            <div><span className="font-semibold">Database:</span> {data?.databaseProvider?.databaseName} ({data?.databaseProvider?.databaseSize})</div>
            <div><span className="font-semibold">SSL Transport:</span> {data?.databaseProvider?.sslTransportConfigured ? 'Enabled' : 'Disabled'}</div>
            <div><span className="font-semibold">Snapshot Policy:</span> {data?.databaseProvider?.automatedSnapshotVerification}</div>
            <p className="p-3 bg-amber-50 text-amber-900 rounded-xl border border-amber-200 mt-2">{data?.databaseProvider?.notice}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><HardDrive className="w-4 h-4 text-emerald-600" /> Object Storage & Migrations</div>
            <div><span className="font-semibold">Storage Provider:</span> {data?.storageProvider?.provider}</div>
            <div><span className="font-semibold">Bucket:</span> {data?.storageProvider?.bucket} ({data?.storageProvider?.configured ? 'Configured' : 'Metadata Fallback'})</div>
            <div><span className="font-semibold">Tracked Active Files:</span> {data?.storageProvider?.trackedFiles}</div>
            <div><span className="font-semibold">Applied Migrations:</span> {data?.schemaMigrations?.total_migrations} (Latest: {data?.schemaMigrations?.latest_migration})</div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'system-health') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="System Administration • Diagnostics"
          title="Live System Health & Runtime Diagnostics"
          subtitle="Measured directly against runtime database queries, applied schema migrations, and provider configuration flags."
          actions={<button type="button" onClick={loadData} className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">Run Health Check</button>}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-slate-500 font-semibold">PostgreSQL Status</div>
            <div className="text-lg font-extrabold text-emerald-700 mt-1">{data?.database?.connected ? 'Connected' : 'Down'} ({data?.database?.latencyMs} ms)</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-slate-500 font-semibold">Migrations Applied</div>
            <div className="text-lg font-extrabold text-slate-900 mt-1">{data?.database?.migrationsApplied ?? 0}</div>
            <div className="text-[11px] text-slate-500 truncate">{data?.database?.latestMigration}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-slate-500 font-semibold">Failed Jobs (7d)</div>
            <div className="text-lg font-extrabold text-slate-900 mt-1">{data?.failedJobs7d ?? 0}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-slate-500 font-semibold">Failed Logins (24h)</div>
            <div className="text-lg font-extrabold text-rose-700 mt-1">{data?.failedLogins24h ?? 0}</div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          {Object.entries(data?.providers || {}).map(([k, v]) => (
            <div key={k} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="uppercase font-bold text-slate-500 text-[10px]">{k}</div>
              <div className="font-bold text-slate-900 mt-1">{v.replace(/_/g, ' ')}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'configuration-history') {
    const rows = Array.isArray(data) ? data : [];
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="System Administration • Change Management" title="Configuration Change History" subtitle="Immutable before/after audit snapshots of settings, branding, RBAC matrix, and sequences (secrets masked)." />
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Key</th><th className="px-4 py-3">Previous</th><th className="px-4 py-3">New</th><th className="px-4 py-3">Changed By</th><th className="px-4 py-3">Date</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-bold text-slate-900"><div>{r.config_key}</div><div className="text-[10px] text-slate-500 uppercase">{r.config_type}</div></td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500 max-w-xs truncate">{JSON.stringify(r.previous_value)}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-blue-700 max-w-xs truncate">{JSON.stringify(r.new_value)}</td>
                  <td className="px-4 py-3">{r.changed_by_name} ({r.changed_by_role})</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'advanced') {
    const rows = Array.isArray(data) ? data : [];
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="System Administration • Advanced" title="Advanced System Controls" subtitle="High-impact application flags requiring Chairman authorization and confirmation." />
        <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />
        <div className="space-y-3">
          {rows.map((r) => {
            const enabled = Boolean(r.value_json?.enabled);
            return (
              <div key={r.key} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-bold text-slate-900 text-sm">{r.label}</div>
                  <p className="text-slate-600 mt-0.5">{r.description}</p>
                  <div className="text-[11px] text-slate-400 mt-1">Dependents: {(r.dependent_modules || []).join(', ')}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAdvancedSetting(r, !enabled)}
                  className={`px-4 py-2 rounded-lg font-bold ${enabled ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'}`}
                >
                  {enabled ? 'Disable' : 'Enable'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Default: Audit Logs
  const auditRows = Array.isArray(data) ? data : [];
  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="System Administration • Audit"
        title="Centralized Immutable Administrative Audit Logs"
        subtitle="Append-only activity logs secured by PostgreSQL mutation triggers across all college modules."
        actions={
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter action..."
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
          />
        }
      />
      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
            <tr><th className="px-4 py-3">Action</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Reason / Correlation</th><th className="px-4 py-3">Timestamp</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {auditRows.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3 font-bold text-slate-900">{a.action}</td>
                <td className="px-4 py-3">{a.actor_name} <span className="text-[10px] uppercase text-blue-700 font-semibold">({a.actor_role})</span></td>
                <td className="px-4 py-3 text-slate-600">{a.entity_type} {a.entity_id ? `#${String(a.entity_id).slice(0, 12)}` : ''}</td>
                <td className="px-4 py-3 text-slate-500">{a.reason || '—'}</td>
                <td className="px-4 py-3 text-slate-500">{formatDate(a.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default SystemAdminOverviewPage;
