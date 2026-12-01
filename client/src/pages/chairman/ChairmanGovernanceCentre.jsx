import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Users,
  Shield,
  FileSpreadsheet,
  ClipboardList,
  Settings,
  Layers,
  Plus,
  KeyRound,
  Lock,
  Unlock,
  CheckCircle2,
} from 'lucide-react';
import apiClient from '../../api/client';
import { useSettings } from '../../context/SettingsContext';
import { ChairmanHeader, ToastBanner, ExportCsvButton, PrintPageButton } from './ChairmanShared';
import { formatDate } from '../../components/fees/feeUtils';

const REPORT_TYPES = [
  { key: 'students', label: 'Student Strength & Directory' },
  { key: 'admissions', label: 'Admissions Conversion' },
  { key: 'fees', label: 'Fee Collection Summary' },
  { key: 'transactions', label: 'Verified Payment Transactions' },
  { key: 'cash', label: 'Cash Treasury Register' },
  { key: 'branches', label: 'Branch-Wise Capacity & Seats' },
  { key: 'faculty', label: 'Faculty & Staff Roster' },
  { key: 'complaints', label: 'Complaints & Resolution' },
  { key: 'publications', label: 'Publications & Toppers' },
  { key: 'attendance', label: 'Attendance Register' },
  { key: 'examinations', label: 'Examinations Schedule' },
];

export const ChairmanGovernanceCentre = ({ mode = 'users' }) => {
  const { slug } = useParams();
  const { refreshSettings } = useSettings();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);

  // Users
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');

  // Permissions
  const [permissions, setPermissions] = useState([]);
  const [permRole, setPermRole] = useState('principal');

  // Reports
  const [reportType, setReportType] = useState('students');
  const [reportData, setReportData] = useState({ rows: [], total: 0 });

  // Audit
  const [auditLogs, setAuditLogs] = useState([]);

  // System Settings
  const [sysForm, setSysForm] = useState({ academicYear: '2026-2027', email: '', phone: '' });

  // Custom Modules
  const [modules, setModules] = useState([]);
  const [modForm, setModForm] = useState({ name: '', slug: '', description: '', allowed_roles: 'chairman,principal' });
  const [fieldModId, setFieldModId] = useState(null);
  const [fieldForm, setFieldForm] = useState({ field_label: '', field_key: '', field_type: 'text', is_required: false, select_options: '' });
  const [activeModData, setActiveModData] = useState({ module: null, fields: [], records: [] });
  const [recordDraft, setRecordDraft] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'users') {
        const res = await apiClient.get('/admin/accounts');
        setUsers(res?.data?.users || res?.data?.accounts || res?.data || []);
      } else if (mode === 'permissions') {
        const res = await apiClient.get('/chairman-control/permissions');
        setPermissions(res?.data || []);
      } else if (mode === 'reports') {
        const res = await apiClient.get(`/chairman-control/reports/${reportType}`);
        setReportData(res?.data || { rows: [], total: 0 });
      } else if (mode === 'audit') {
        const res = await apiClient.get('/admin/audit-logs');
        setAuditLogs(res?.data?.logs || res?.data || []);
      } else if (mode === 'system') {
        const res = await apiClient.get('/admin/college-settings');
        if (res?.data) {
          setSysForm({
            academicYear: res.data.academicYear || res.data.academic_year || '2026-2027',
            email: res.data.email || res.data.contact_email || '',
            phone: res.data.phone || res.data.contact_phone || '',
          });
        }
      } else if (mode === 'custom-builder') {
        const res = await apiClient.get('/chairman-control/custom-modules');
        setModules(res?.data || []);
      } else if (mode === 'custom-view' && slug) {
        const res = await apiClient.get(`/chairman-control/custom-modules/${slug}/records`);
        if (res?.data) setActiveModData(res.data);
      }
    } finally {
      setLoading(false);
    }
  }, [mode, reportType, slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ==================== 1. USER ACCOUNTS ====================
  if (mode === 'users') {
    const handleAcc = async (id, action) => {
      await apiClient.post(`/admin/accounts/${id}/${action}`);
      setNotice({ type: 'success', message: `Account action "${action}" applied to user #${id}.` });
      await loadData();
    };
    const list = (Array.isArray(users) ? users : []).filter((u) => !roleFilter || (u.role || u.role_name) === roleFilter);
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="User Accounts & Permissions • Part 18"
          title="Institutional User Accounts Control"
          subtitle="Supervise every account across Chairman, Principal, Faculty, Accountant, Student, Parent, and Admission Staff roles."
          actions={
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold">
              <option value="">All Roles</option>
              <option value="chairman">Chairman</option><option value="principal">Principal</option>
              <option value="faculty">Faculty</option><option value="accountant">Accountant</option>
              <option value="student">Student</option><option value="parent">Parent</option>
            </select>
          }
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Security Controls</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">Loading accounts...</td></tr>
              ) : list.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3"><div className="font-bold text-slate-900">{u.full_name || u.name}</div><div className="text-[11px] text-slate-500">{u.email}</div></td>
                  <td className="px-4 py-3 uppercase font-semibold text-blue-700">{u.role_name || u.role}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${u.is_suspended || u.is_locked ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {u.is_suspended ? 'suspended' : u.is_locked ? 'locked' : 'active'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5">
                    <button type="button" onClick={() => handleAcc(u.id, 'send-password-reset')} className="px-2 py-1 rounded border border-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1"><KeyRound className="w-3 h-3" /> Reset PW</button>
                    <button type="button" onClick={() => handleAcc(u.id, u.is_locked ? 'unlock' : 'lock')} className="px-2 py-1 rounded border border-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1">
                      {u.is_locked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}{u.is_locked ? 'Unlock' : 'Lock'}
                    </button>
                    <button type="button" onClick={() => handleAcc(u.id, u.is_suspended ? 'reactivate' : 'suspend')} className="px-2 py-1 rounded border border-amber-200 text-amber-800 font-semibold">
                      {u.is_suspended ? 'Activate' : 'Suspend'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== 2. ROLE PERMISSIONS MATRIX ====================
  if (mode === 'permissions') {
    const togglePerm = async (row, flag) => {
      const updated = { ...row, [flag]: !row[flag] };
      await apiClient.put('/chairman-control/permissions', updated);
      setNotice({ type: 'success', message: `Saved permission ${flag} for ${row.role_name} → ${row.module_label}.` });
      await loadData();
    };
    const roleRows = permissions.filter((p) => p.role_name === permRole);
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="User Accounts & Permissions • Part 18"
          title="Role-Based Access Control Matrix"
          subtitle="Granular View, Create, Edit, Delete, Approve, Publish, and Export controls stored in database."
          actions={
            <select value={permRole} onChange={(e) => setPermRole(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold">
              <option value="principal">Principal</option><option value="faculty">Faculty</option>
              <option value="accountant">Accountant</option><option value="admission_staff">Admission Staff</option>
              <option value="student">Student</option><option value="parent">Parent</option>
            </select>
          }
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Module</th><th className="px-3 py-3 text-center">View</th><th className="px-3 py-3 text-center">Create</th><th className="px-3 py-3 text-center">Edit</th><th className="px-3 py-3 text-center">Delete</th><th className="px-3 py-3 text-center">Approve</th><th className="px-3 py-3 text-center">Publish</th><th className="px-3 py-3 text-center">Export</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {roleRows.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">No overrides saved for this role yet.</td></tr>
              ) : roleRows.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{p.module_label || p.module_key}</td>
                  {['can_view', 'can_create', 'can_edit', 'can_delete', 'can_approve', 'can_publish', 'can_export'].map((col) => (
                    <td key={col} className="px-3 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => togglePerm(p, col)}
                        className={`w-7 h-7 rounded-md font-bold text-[10px] ${p[col] ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-400'}`}
                      >
                        {p[col] ? 'ON' : 'OFF'}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== 3. EXECUTIVE REPORTS ====================
  if (mode === 'reports') {
    const rows = Array.isArray(reportData?.rows) ? reportData.rows : [];
    const cols = rows.length > 0 ? Object.keys(rows[0]).slice(0, 7).map((k) => ({ key: k, label: k.replace(/_/g, ' ').toUpperCase() })) : [];
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Reports & Analytics • Part 19"
          title="Multi-Module Institutional Reports & Exports"
          subtitle="Generate real-time database reports across every college division and export to CSV or printable PDF."
          actions={
            <div className="flex items-center gap-2">
              <ExportCsvButton filename={`${reportType}-report.csv`} columns={cols} rows={rows} />
              <PrintPageButton />
            </div>
          }
        />

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap gap-2 text-xs">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.key}
              type="button"
              onClick={() => setReportType(rt.key)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                reportType === rt.key ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 inline mr-1" />{rt.label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
          <div className="px-5 py-3 border-b border-slate-100 text-xs font-bold text-slate-900">
            {REPORT_TYPES.find((r) => r.key === reportType)?.label} ({rows.length} record{rows.length === 1 ? '' : 's'})
          </div>
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Generating report from PostgreSQL...</div>
          ) : rows.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No records present in this report dataset yet.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[10px] uppercase">
                <tr>{cols.map((c) => <th key={c.key} className="px-4 py-3">{c.label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, idx) => (
                  <tr key={idx}>
                    {cols.map((c) => <td key={c.key} className="px-4 py-2.5 text-slate-700 max-w-xs truncate">{String(r[c.key] ?? '—')}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  // ==================== 4. AUDIT LOGS ====================
  if (mode === 'audit') {
    const logs = Array.isArray(auditLogs) ? auditLogs : [];
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="Security & Audit Logs • Part 19" title="Security, Auth & Administrative Audit Trail" subtitle="Immutable compliance trail recording logins, role changes, fee overrides, academic year updates, and website changes." />
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Action</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Details / IP</th><th className="px-4 py-3">Timestamp</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No audit entries logged yet.</td></tr>
              ) : logs.map((l, idx) => (
                <tr key={l.id || idx}>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{l.action || l.event_type || 'AUDIT_EVENT'}</td>
                  <td className="px-4 py-3 text-slate-700">{l.actor_email || l.user_email || `User #${l.actor_id || l.user_id || 'System'}`}</td>
                  <td className="px-4 py-3 text-slate-500 max-w-sm truncate">{l.details ? (typeof l.details === 'string' ? l.details : JSON.stringify(l.details)) : l.ip_address || '—'}</td>
                  <td className="px-4 py-3 text-slate-400">{formatDate(l.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== 5. SYSTEM SETTINGS ====================
  if (mode === 'system') {
    const saveSys = async (e) => {
      e.preventDefault();
      await apiClient.put('/admin/college-settings', sysForm);
      await refreshSettings?.();
      setNotice({ type: 'success', message: 'System configuration updated.' });
    };
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="System Settings • Part 19" title="Global ERP System & Mail Configuration" subtitle="Configure default academic session, institutional notification email, and platform defaults." />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />
        <form onSubmit={saveSys} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div><label className="font-semibold text-slate-700 block mb-1">Active Display Academic Year</label><input value={sysForm.academicYear} onChange={(e) => setSysForm({ ...sysForm, academicYear: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Primary System Email</label><input value={sysForm.email} onChange={(e) => setSysForm({ ...sysForm, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Support / Emergency Helpline</label><input value={sysForm.phone} onChange={(e) => setSysForm({ ...sysForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-slate-700">
            <Settings className="w-4 h-4 text-blue-600" />
            <span>PostgreSQL Ledger & Brevo Transactional Email Service connected via environment secrets.</span>
          </div>
          <div className="flex justify-end"><button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save System Settings</button></div>
        </form>
      </div>
    );
  }

  // ==================== 6. LIVE CUSTOM MODULE RECORD WORKSPACE ====================
  if (mode === 'custom-view') {
    const mod = activeModData?.module;
    const fields = activeModData?.fields || [];
    const records = activeModData?.records || [];

    const handleCreateRecord = async (e) => {
      e.preventDefault();
      await apiClient.post(`/chairman-control/custom-modules/${slug}/records`, { data: recordDraft });
      setNotice({ type: 'success', message: `Record added to "${mod?.name || slug}".` });
      setRecordDraft({});
      await loadData();
    };

    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Dynamic Custom Module • Part 20"
          title={mod?.name || slug}
          subtitle={mod?.description || 'Custom institutional register managed by the Chairman.'}
          actions={
            <div className="flex items-center gap-2">
              <ExportCsvButton
                filename={`${slug}-records.csv`}
                columns={fields.map((f) => ({ key: f.field_key, label: f.field_label }))}
                rows={records.map((r) => (typeof r.record_data === 'string' ? JSON.parse(r.record_data) : r.record_data || {}))}
              />
              <Link to="/dashboard/chairman/custom-modules" className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700">
                Edit Module Fields
              </Link>
            </div>
          }
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        {fields.length > 0 && (
          <form onSubmit={handleCreateRecord} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
            <div className="font-bold text-slate-900">Add New Entry</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {fields.map((f) => (
                <div key={f.id}>
                  <label className="font-semibold text-slate-700 block mb-1">{f.field_label}{f.is_required ? ' *' : ''}</label>
                  {f.field_type === 'textarea' ? (
                    <textarea required={f.is_required} value={recordDraft[f.field_key] || ''} onChange={(e) => setRecordDraft({ ...recordDraft, [f.field_key]: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  ) : f.field_type === 'select' ? (
                    <select required={f.is_required} value={recordDraft[f.field_key] || ''} onChange={(e) => setRecordDraft({ ...recordDraft, [f.field_key]: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                      <option value="">Choose...</option>
                      {(f.select_options || '').split(',').map((opt) => opt.trim()).filter(Boolean).map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={f.field_type === 'number' ? 'number' : f.field_type === 'date' ? 'date' : 'text'}
                      required={f.is_required}
                      value={recordDraft[f.field_key] || ''}
                      onChange={(e) => setRecordDraft({ ...recordDraft, [f.field_key]: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200"
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end"><button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Record</button></div>
          </form>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">ID</th>
                {fields.map((f) => <th key={f.id} className="px-4 py-3">{f.field_label}</th>)}
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.length === 0 ? (
                <tr><td colSpan={fields.length + 2} className="px-4 py-8 text-center text-slate-500">No entries recorded in {mod?.name || slug} yet.</td></tr>
              ) : records.map((r) => {
                const payload = typeof r.record_data === 'string' ? JSON.parse(r.record_data) : r.record_data || {};
                return (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono text-slate-500">#{r.id}</td>
                    {fields.map((f) => <td key={f.id} className="px-4 py-3 text-slate-800">{String(payload[f.field_key] ?? '—')}</td>)}
                    <td className="px-4 py-3 text-slate-400">{formatDate(r.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== 7. CUSTOM MODULE & FIELD BUILDER ====================
  const handleCreateModule = async (e) => {
    e.preventDefault();
    try {
      const created = await apiClient.post('/chairman-control/custom-modules', modForm);
      setNotice({ type: 'success', message: `Custom module "${modForm.name}" created and mounted in sidebar! Refresh sidebar or add fields below.` });
      setFieldModId(created?.data?.id || null);
      setModForm({ name: '', slug: '', description: '', allowed_roles: 'chairman,principal' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to create custom module.' });
    }
  };

  const handleAddField = async (e) => {
    e.preventDefault();
    if (!fieldModId) return;
    await apiClient.post(`/chairman-control/custom-modules/${fieldModId}/fields`, fieldForm);
    setNotice({ type: 'success', message: `Field "${fieldForm.field_label}" added to module.` });
    setFieldForm({ field_label: '', field_key: '', field_type: 'text', is_required: false, select_options: '' });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Custom Module & Field Builder • Part 20"
        title="Custom Institutional Modules & Metadata Schema"
        subtitle="Create dynamic database-backed modules (Hostel, Transport, Scholarships, Alumni, Asset Register) with typed fields that immediately appear in the sidebar."
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <form onSubmit={handleCreateModule} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
        <div className="font-bold text-sm text-slate-900 flex items-center gap-2"><Layers className="w-4 h-4 text-blue-600" /> Create New Dynamic Module</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input required placeholder="Module Name (e.g. College Transport)" value={modForm.name} onChange={(e) => setModForm({ ...modForm, name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
          <input placeholder="URL Slug (auto if blank, e.g. transport)" value={modForm.slug} onChange={(e) => setModForm({ ...modForm, slug: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
          <input placeholder="Description" value={modForm.description} onChange={(e) => setModForm({ ...modForm, description: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
        </div>
        <div className="flex justify-end"><button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold"><Plus className="w-4 h-4" /> Create Module</button></div>
      </form>

      {fieldModId && (
        <form onSubmit={handleAddField} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="font-bold text-sm text-slate-900">Add Custom Field to Module #{fieldModId}</div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input required placeholder="Field Label (e.g. Bus Route No)" value={fieldForm.field_label} onChange={(e) => setFieldForm({ ...fieldForm, field_label: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
            <select value={fieldForm.field_type} onChange={(e) => setFieldForm({ ...fieldForm, field_type: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="select">Dropdown Select</option><option value="textarea">Long Text</option>
            </select>
            <input placeholder="Dropdown options (comma separated)" value={fieldForm.select_options} onChange={(e) => setFieldForm({ ...fieldForm, select_options: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">Add Field</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {modules.map((m) => (
          <div key={m.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900">{m.name}</span>
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase"><CheckCircle2 className="w-3 h-3 inline mr-0.5" />Live</span>
            </div>
            <p className="text-slate-500">{m.description || `Custom module (/custom/${m.slug})`}</p>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 font-semibold">
              <button type="button" onClick={() => setFieldModId(m.id)} className="text-blue-600 hover:underline">+ Add Fields</button>
              <Link to={`/dashboard/chairman/custom/${m.slug}`} className="px-3 py-1 rounded bg-slate-900 text-white">Open Workspace →</Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ChairmanGovernanceCentre;
