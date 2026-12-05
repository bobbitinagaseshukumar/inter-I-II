import React, { useEffect, useState, useCallback } from 'react';
import { Database, CheckCircle2, Play, ShieldCheck, History, FileBarChart, RefreshCw } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const extract = (res) => res?.data?.data ?? res?.data ?? null;

export default function SecurityBackupRecoveryReportsPage({ mode = 'backups' }) {
  const toast = useToast();
  const [backupState, setBackupState] = useState(null);
  const [reports, setReports] = useState(null);
  const [running, setRunning] = useState(false);

  const loadData = useCallback(async () => {
    try {
      if (mode === 'reports') {
        const res = await apiClient.get('/admin/security/reports');
        setReports(extract(res));
      } else {
        const res = await apiClient.get('/admin/security/backups');
        setBackupState(extract(res));
      }
    } catch {
      toast.error('Failed to load backup, recovery, or security reports');
    }
  }, [mode, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateCheckpoint = async () => {
    setRunning(true);
    try {
      const res = await apiClient.post('/admin/security/backups/checkpoint', {});
      toast.success(`Recorded verified metadata snapshot ${extract(res)?.backup_ref}`);
      loadData();
    } catch {
      toast.error('Failed to record backup checkpoint');
    } finally {
      setRunning(false);
    }
  };

  const handleVerifyBackup = async (id) => {
    try {
      const res = await apiClient.post(`/admin/security/backups/${id}/verify`);
      const data = extract(res);
      toast.success(`Backup verification: ${data?.verification?.result}`);
      loadData();
    } catch {
      toast.error('Verification run failed');
    }
  };

  const handleRunIsolatedRestoreTest = async () => {
    setRunning(true);
    try {
      const res = await apiClient.post('/admin/security/restore-tests', {});
      const data = extract(res);
      toast.success(`Isolated schema restore test ${data?.status} (${data?.records_validated ?? 0} records validated in ${data?.duration_ms ?? 0}ms)`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Isolated restore test failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'backup-verification'
                ? 'Backup Integrity Verification'
                : mode === 'restore-testing'
                  ? 'Isolated Environment Restore Testing'
                  : mode === 'disaster-recovery'
                    ? 'Disaster Recovery Runbooks & RPO/RTO Governance'
                    : mode === 'recovery-history'
                      ? 'Backup, Verification & Restore Exercise History'
                      : mode === 'reports'
                        ? 'Real-Time Enterprise Security Reports'
                        : 'Backup Management & Provider Status'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Provider-verified snapshots, checksum validation, isolated schema restore drills, and real telemetry reports.
            </p>
          </div>
          {mode !== 'reports' && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={running}
                onClick={handleCreateCheckpoint}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <Database className="w-4 h-4 text-blue-600" /> Record Metadata Checkpoint
              </button>
              <button
                type="button"
                disabled={running}
                onClick={handleRunIsolatedRestoreTest}
                className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
              >
                <Play className="w-4 h-4" /> Execute Isolated Schema Restore Test
              </button>
            </div>
          )}
        </div>

        {backupState?.providerStatus && mode !== 'reports' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
              <p className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-600" /> Database Backup Provider
              </p>
              <p>{backupState.providerStatus.databaseProvider?.provider}</p>
              <p className="text-slate-600">
                DB Size: <strong>{backupState.providerStatus.databaseProvider?.databaseSize}</strong> · SSL: <strong>{String(backupState.providerStatus.databaseProvider?.sslTransportConfigured)}</strong>
              </p>
              <p className="text-slate-500">{backupState.providerStatus.databaseProvider?.notice}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
              <p className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600" /> Object Storage Provider
              </p>
              <p>{backupState.providerStatus.storageProvider?.provider}</p>
              <p className="text-slate-600">
                Bucket: <strong>{backupState.providerStatus.storageProvider?.bucket}</strong> · Tracked Files: <strong>{backupState.providerStatus.storageProvider?.trackedFiles}</strong>
              </p>
              <p className="text-slate-500">
                Migrations Applied: <strong>{backupState.providerStatus.schemaMigrations?.total_migrations}</strong> ({backupState.providerStatus.schemaMigrations?.latest_migration})
              </p>
            </div>
          </div>
        )}

        {['backups', 'backup-verification', 'recovery-history'].includes(mode) && backupState && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <div className="p-3.5 border-b border-slate-100 text-xs font-bold text-slate-900">Tracked Backup Artifacts</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Backup Reference</th>
                  <th className="p-3">Category / Provider</th>
                  <th className="p-3">Checksum</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Verify</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(backupState.backupRecords || []).map((b) => (
                  <tr key={b.id}>
                    <td className="p-3 font-mono font-bold">{b.backup_ref}</td>
                    <td className="p-3">{b.backup_category} · {b.provider_name}</td>
                    <td className="p-3 font-mono text-[11px]">{String(b.checksum_sha256 || '').slice(0, 16)}...</td>
                    <td className="p-3 uppercase font-bold">{b.status}</td>
                    <td className="p-3 text-right">
                      <button type="button" onClick={() => handleVerifyBackup(b.id)} className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-semibold">
                        Verify Now
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {['restore-testing', 'recovery-history'].includes(mode) && backupState && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <div className="p-3.5 border-b border-slate-100 text-xs font-bold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-blue-600" /> Isolated Schema Restore Verification Runs
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Schema / Environment</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">FK & Schema Validated</th>
                  <th className="p-3">Records Checked</th>
                  <th className="p-3">Duration</th>
                  <th className="p-3">Executed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(backupState.restoreTests || []).map((rt) => (
                  <tr key={rt.id}>
                    <td className="p-3 font-mono">{rt.isolated_schema}</td>
                    <td className="p-3 uppercase font-bold text-emerald-700">{rt.status}</td>
                    <td className="p-3">{rt.schema_validated && rt.fk_integrity_validated ? 'Passed' : 'Failed'}</td>
                    <td className="p-3">{rt.records_validated}</td>
                    <td className="p-3">{rt.duration_ms ?? 0}ms</td>
                    <td className="p-3 text-slate-500">{new Date(rt.started_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'disaster-recovery' && backupState && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(backupState.disasterRecoveryPlans || []).map((p) => (
              <div key={p.id} className="bg-white rounded-xl border border-slate-200 p-4 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-900">{p.title}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{p.scenario_key}</span>
                </div>
                <p className="text-slate-600">
                  RPO Target: <strong>{p.rpo_target_minutes ? `${p.rpo_target_minutes} min` : 'Requires Executive Approval'}</strong> · RTO Target:{' '}
                  <strong>{p.rto_target_minutes ? `${p.rto_target_minutes} min` : 'Requires Executive Approval'}</strong>
                </p>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {(p.runbook_steps_json || []).map((step, i) => <li key={i}>{step}</li>)}
                </ul>
              </div>
            ))}
          </div>
        )}

        {mode === 'reports' && reports && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
              <p className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <FileBarChart className="w-4 h-4 text-blue-600" /> Auth & Access Report
              </p>
              <p>Failed Logins ({reports.overview?.windowDays}d): <strong>{reports.overview?.metrics?.failedLoginAttempts}</strong></p>
              <p>Locked Accounts: <strong>{reports.overview?.metrics?.lockedAccounts}</strong></p>
              <p>Unauthorized API Attempts: <strong>{reports.overview?.metrics?.unauthorizedApiAttempts}</strong></p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
              <p className="font-bold text-sm text-slate-900">RBAC & Audit Integrity Report</p>
              <p>Privileged Accounts: <strong>{reports.rbac?.privilegedUsers?.length || 0}</strong></p>
              <p>Audit Chain Entries Checked: <strong>{reports.auditChain?.checkedCount || 0}</strong></p>
              <p>Audit Chain Intact: <strong>{reports.auditChain?.intact ? 'Yes' : 'Broken Links Detected'}</strong></p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
              <p className="font-bold text-sm text-slate-900">Backup & DR Readiness Report</p>
              <p>Last Verified Backup: <strong>{reports.lastVerifiedBackup?.backup_ref || 'None verified'}</strong></p>
              <p>Last Restore Test: <strong>{reports.lastSuccessfulRestoreTest?.status || 'Not executed'}</strong></p>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
