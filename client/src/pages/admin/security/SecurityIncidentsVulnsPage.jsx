import React, { useEffect, useState, useCallback } from 'react';
import { ShieldAlert, Plus, CheckCircle2, Search, PackageCheck, RefreshCw, Play } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const extract = (res) => res?.data?.data ?? res?.data ?? null;

export default function SecurityIncidentsVulnsPage({ mode = 'incidents' }) {
  const toast = useToast();
  const [incidents, setIncidents] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [vulnData, setVulnData] = useState({ findings: [], inventory: [] });
  const [scanning, setScanning] = useState(false);

  const [newIncident, setNewIncident] = useState({
    title: '',
    incident_type: 'suspicious_login',
    severity: 'high',
    description: '',
    affected_module: 'Authentication',
  });

  const [containment, setContainment] = useState({
    actionType: 'notify_admins',
    targetId: '',
    reason: '',
    confirmed: true,
  });

  const loadData = useCallback(async () => {
    try {
      if (mode === 'incidents' || mode === 'incident-response') {
        const res = await apiClient.get('/admin/security/incidents');
        setIncidents(extract(res) || []);
      } else {
        const res = await apiClient.get('/admin/security/vulnerabilities');
        setVulnData(extract(res) || { findings: [], inventory: [] });
      }
    } catch {
      toast.error('Failed to load incident or vulnerability records');
    }
  }, [mode, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateIncident = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/admin/security/incidents', newIncident);
      toast.success('Security incident registered cleanly');
      setNewIncident({ ...newIncident, title: '', description: '' });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to report incident');
    }
  };

  const handleLoadIncidentDetail = async (id) => {
    try {
      const res = await apiClient.get(`/admin/security/incidents/${id}`);
      setSelectedIncident(extract(res));
    } catch {
      toast.error('Failed to inspect incident timeline');
    }
  };

  const handleExecuteContainment = async (e) => {
    e.preventDefault();
    if (!selectedIncident) return;
    try {
      const res = await apiClient.post(`/admin/security/incidents/${selectedIncident.id}/actions`, containment);
      toast.success(extract(res)?.result_message || 'Containment action executed');
      handleLoadIncidentDetail(selectedIncident.id);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Containment execution failed');
    }
  };

  const handleRunVulnScan = async () => {
    setScanning(true);
    try {
      const res = await apiClient.post('/admin/security/vulnerabilities/scan');
      const data = extract(res);
      toast.success(`Live npm audit & configuration scan finished (${data?.count ?? 0} findings checked)`);
      loadData();
    } catch {
      toast.error('Vulnerability scan failed');
    } finally {
      setScanning(false);
    }
  };

  const handleUpdateVulnStatus = async (id, fix_status) => {
    try {
      await apiClient.post(`/admin/security/vulnerabilities/${id}/remediation`, {
        fix_status,
        remediation_notes: `Updated triage status to ${fix_status}`,
      });
      toast.success(`Finding updated to ${fix_status}`);
      loadData();
    } catch {
      toast.error('Failed to update finding');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'incident-response'
                ? 'Controlled Incident Containment & Response'
                : mode === 'vulnerabilities'
                  ? 'Vulnerability & Configuration Hygiene Management'
                  : mode === 'dependencies'
                    ? 'Software Dependency Inventory'
                    : 'Security Incident Command Center'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Authorized containment workflows, immutable incident timelines, and real npm audit + runtime scans.
            </p>
          </div>
          {(mode === 'vulnerabilities' || mode === 'dependencies') && (
            <button
              type="button"
              disabled={scanning}
              onClick={handleRunVulnScan}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} /> Run Live Security Scan
            </button>
          )}
        </div>

        {(mode === 'incidents' || mode === 'incident-response') && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleCreateIncident} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-rose-600" /> Report Security Incident
              </h2>
              <input
                required
                placeholder="Incident Title"
                value={newIncident.title}
                onChange={(e) => setNewIncident({ ...newIncident, title: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newIncident.incident_type}
                  onChange={(e) => setNewIncident({ ...newIncident, incident_type: e.target.value })}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="suspicious_login">Suspicious Login</option>
                  <option value="account_compromise">Account Compromise</option>
                  <option value="unauthorized_access">Unauthorized Access</option>
                  <option value="integration_credential_leak">Integration Credential Leak</option>
                  <option value="suspicious_file_upload">Suspicious File Upload</option>
                  <option value="application_vulnerability">Application Vulnerability</option>
                </select>
                <select
                  value={newIncident.severity}
                  onChange={(e) => setNewIncident({ ...newIncident, severity: e.target.value })}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <textarea
                rows={3}
                required
                placeholder="Detailed description and observed indicators..."
                value={newIncident.description}
                onChange={(e) => setNewIncident({ ...newIncident, description: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold">
                Register Security Incident
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600" /> Registered Incidents ({incidents.length})
              </h2>
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {incidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => handleLoadIncidentDetail(inc.id)}
                    className="w-full text-left py-2.5 hover:bg-slate-50 px-2 rounded"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{inc.incident_code} — {inc.title}</span>
                      <span className="uppercase font-bold text-rose-600">{inc.severity} · {inc.status}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{inc.description}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {selectedIncident && (mode === 'incidents' || mode === 'incident-response') && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">
                Response Workspace: {selectedIncident.incident_code} — {selectedIncident.title}
              </h3>
              <span className="text-xs font-bold uppercase text-indigo-700">{selectedIncident.status}</span>
            </div>

            <form onSubmit={handleExecuteContainment} className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <select
                value={containment.actionType}
                onChange={(e) => setContainment({ ...containment, actionType: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="notify_admins">Notify Executive Admins</option>
                <option value="revoke_sessions">Revoke Compromised Sessions</option>
                <option value="lock_account">Temporarily Lock User Account</option>
                <option value="disable_integration">Disable Compromised Integration</option>
                <option value="pause_unsafe_jobs">Pause Unsafe Scheduled Job</option>
                <option value="restrict_file_access">Restrict File Access</option>
              </select>
              <input
                placeholder="Target ID / Key (optional for notify)"
                value={containment.targetId}
                onChange={(e) => setContainment({ ...containment, targetId: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg"
              />
              <input
                placeholder="Authorization reason"
                value={containment.reason}
                onChange={(e) => setContainment({ ...containment, reason: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg"
              />
              <button type="submit" className="px-3 py-2 rounded-lg bg-slate-900 text-white font-semibold inline-flex items-center justify-center gap-1">
                <Play className="w-3.5 h-3.5" /> Execute Containment
              </button>
            </form>

            <div className="space-y-1.5 text-xs">
              <p className="font-bold text-slate-700">Immutable Investigation & Action Timeline:</p>
              {(selectedIncident.history || []).map((h) => (
                <div key={h.id} className="p-2 rounded bg-slate-50 border border-slate-100 flex justify-between">
                  <span>{h.note}</span>
                  <span className="text-slate-400">{new Date(h.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'vulnerabilities' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Scope / Package</th>
                  <th className="p-3">Advisory</th>
                  <th className="p-3">Severity</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(vulnData.findings || []).map((f) => (
                  <tr key={f.id}>
                    <td className="p-3 font-semibold">{f.target_scope} · {f.package_name}</td>
                    <td className="p-3">{f.advisory_title}</td>
                    <td className="p-3 uppercase font-bold text-rose-600">{f.severity}</td>
                    <td className="p-3 uppercase font-bold">{f.fix_status}</td>
                    <td className="p-3 text-right">
                      {f.fix_status !== 'resolved' && (
                        <button type="button" onClick={() => handleUpdateVulnStatus(f.id, 'triaged')} className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-semibold">
                          Mark Triaged
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'dependencies' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <div className="p-4 border-b border-slate-100 text-xs font-bold text-slate-900 flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-blue-600" /> Verified Production Package Inventory ({vulnData.inventory?.length || 0})
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Workspace</th>
                  <th className="p-3">Package</th>
                  <th className="p-3">Declared Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(vulnData.inventory || []).map((dep, idx) => (
                  <tr key={`${dep.scope}-${dep.name}-${idx}`}>
                    <td className="p-3 uppercase font-semibold">{dep.scope}</td>
                    <td className="p-3 font-mono">{dep.name}</td>
                    <td className="p-3">{dep.version}</td>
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
