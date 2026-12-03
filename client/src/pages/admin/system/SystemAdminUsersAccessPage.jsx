import React, { useEffect, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, Download, KeyRound, Lock, Mail, Plus, Shield, Trash2, Unlock, UserCheck, UserPlus, Users } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../chairman/ChairmanShared';
import { formatDate } from '../../../components/fees/feeUtils';

export const SystemAdminUsersAccessPage = ({ mode = 'users' }) => {
  const location = useLocation();
  const initialStatus = new URLSearchParams(location.search).get('status') || '';

  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  // Users Directory
  const [usersData, setUsersData] = useState({ total: 0, users: [] });
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState(initialStatus);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({ email: '', username: '', roleName: 'faculty', password: '' });

  // Roles & Permissions
  const [roles, setRoles] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [rolePerms, setRolePerms] = useState([]);
  const [compareRightId, setCompareRightId] = useState(null);
  const [comparison, setComparison] = useState(null);

  // Role Assignments
  const [assignments, setAssignments] = useState([]);
  const [assignForm, setAssignForm] = useState({ userId: '', roleId: '', branchId: '', departmentId: '', expiresAt: '', isPrimary: false });

  // Invitations
  const [invitations, setInvitations] = useState([]);
  const [invForm, setInvForm] = useState({ email: '', fullName: '', roleName: 'faculty' });

  // Sessions & Security Policies
  const [sessions, setSessions] = useState([]);
  const [loginEvents, setLoginEvents] = useState([]);
  const [secPolicies, setSecPolicies] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'users') {
        const res = await apiClient.get('/system-admin/users', {
          params: { search: userSearch || undefined, role: userRoleFilter || undefined, status: userStatusFilter || undefined, limit: 50 },
        });
        setUsersData(res?.data || { total: 0, users: [] });
      } else if (mode === 'roles-permissions') {
        const rolesRes = await apiClient.get('/system-admin/roles');
        const list = Array.isArray(rolesRes?.data) ? rolesRes.data : [];
        setRoles(list);
        const rId = selectedRoleId || list[0]?.id;
        if (rId) {
          setSelectedRoleId(rId);
          const pRes = await apiClient.get(`/system-admin/roles/${rId}/permissions`);
          setRolePerms(pRes?.data?.permissions || []);
        }
      } else if (mode === 'role-assignments') {
        const [aRes, uRes, rRes] = await Promise.all([
          apiClient.get('/system-admin/role-assignments'),
          apiClient.get('/system-admin/users', { params: { limit: 100 } }),
          apiClient.get('/system-admin/roles'),
        ]);
        setAssignments(Array.isArray(aRes?.data) ? aRes.data : []);
        setUsersData(uRes?.data || { users: [] });
        setRoles(Array.isArray(rRes?.data) ? rRes.data : []);
      } else if (mode === 'invitations') {
        const res = await apiClient.get('/system-admin/invitations');
        setInvitations(Array.isArray(res?.data) ? res.data : []);
      } else if (mode === 'sessions') {
        const [sRes, lRes] = await Promise.all([
          apiClient.get('/system-admin/sessions'),
          apiClient.get('/system-admin/login-activity'),
        ]);
        setSessions(Array.isArray(sRes?.data) ? sRes.data : []);
        setLoginEvents(Array.isArray(lRes?.data) ? lRes.data : []);
      } else if (mode === 'security') {
        const [pRes, lRes] = await Promise.all([
          apiClient.get('/system-admin/settings', { params: { category: 'security' } }),
          apiClient.get('/system-admin/login-activity', { params: { eventType: 'LOGIN_FAILED' } }),
        ]);
        setSecPolicies(Array.isArray(pRes?.data) ? pRes.data : []);
        setLoginEvents(Array.isArray(lRes?.data) ? lRes.data : []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to load security & access data' });
    } finally {
      setLoading(false);
    }
  }, [mode, userSearch, userRoleFilter, userStatusFilter, selectedRoleId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createAccount = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/system-admin/users', newUser);
      setNotice({ type: 'success', message: `User ${newUser.email} created cleanly with canonical assignment.` });
      setShowAddUser(false);
      setNewUser({ email: '', username: '', roleName: 'faculty', password: '' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'User creation failed' });
    }
  };

  const applyUserLifecycle = async (userId, action) => {
    try {
      await apiClient.patch(`/system-admin/users/${userId}/status`, { action });
      setNotice({ type: 'success', message: `Action "${action}" executed and audited.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Action denied' });
    }
  };

  const exportUsers = async () => {
    try {
      const res = await apiClient.get('/system-admin/users/export');
      const rows = res?.data?.rows || [];
      const headers = ['id', 'email', 'role_name', 'is_active', 'is_locked', 'created_at'];
      const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `users-directory-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setNotice({ type: 'success', message: `Exported ${rows.length} user records (secrets excluded & logged).` });
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || 'Export blocked by data governance policy' });
    }
  };

  if (loading) return <div className="h-56 bg-slate-100 rounded-2xl animate-pulse" />;

  if (mode === 'users') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="System Administration • User Governance"
          title="Institutional User Accounts Management"
          subtitle="Unified user directory across students, parents, faculty, staff, and executives with lifecycle controls and governed exports."
          actions={
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={exportUsers} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold inline-flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> Governed Export
              </button>
              <button type="button" onClick={() => setShowAddUser((p) => !p)} className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5" /> Add User
              </button>
            </div>
          }
        />
        <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />

        {showAddUser && (
          <form onSubmit={createAccount} className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <input required type="email" placeholder="Official Email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
            <input placeholder="Username (optional)" value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
            <select value={newUser.roleName} onChange={(e) => setNewUser({ ...newUser, roleName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200">
              <option value="principal">Principal</option>
              <option value="accountant">Accountant</option>
              <option value="faculty">Faculty</option>
              <option value="admission_staff">Admission Staff</option>
              <option value="hr_admin">HR Admin</option>
              <option value="librarian">Librarian</option>
              <option value="student">Student</option>
              <option value="parent">Parent</option>
            </select>
            <input type="password" placeholder="Initial Password (min 8 strong)" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-bold">Provision User</button>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap gap-3 text-xs">
          <input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search name, email, username..." className="px-3 py-2 rounded-lg border border-slate-200 min-w-[220px]" />
          <select value={userRoleFilter} onChange={(e) => setUserRoleFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200">
            <option value="">All Roles</option>
            <option value="chairman">Chairman</option><option value="principal">Principal</option>
            <option value="accountant">Accountant</option><option value="faculty">Faculty</option>
            <option value="student">Student</option><option value="parent">Parent</option>
          </select>
          <select value={userStatusFilter} onChange={(e) => setUserStatusFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200">
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Suspended / Inactive</option>
            <option value="locked">Locked</option>
            <option value="no_role">Without Role Assignment</option>
          </select>
          <span className="ml-auto self-center font-semibold text-slate-500">Showing {usersData.users?.length || 0} of {usersData.total || 0}</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">User Identity</th><th className="px-4 py-3">Role & Dept</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Lifecycle Controls</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(usersData.users || []).map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{u.full_name}</div>
                    <div className="text-[11px] text-slate-500">{u.email} {u.admission_number ? `• ${u.admission_number}` : ''} {u.employee_code ? `• ${u.employee_code}` : ''}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-bold uppercase text-blue-700">{u.role_name}</span>
                    {u.department_name && <div className="text-[11px] text-slate-500">{u.department_name}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${!u.is_active ? 'bg-amber-50 text-amber-800' : u.is_locked ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {!u.is_active ? 'suspended' : u.is_locked ? 'locked' : 'active'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    <button type="button" onClick={() => applyUserLifecycle(u.id, u.is_locked ? 'unlock' : 'lock')} className="px-2 py-1 rounded border border-slate-200 font-semibold">
                      {u.is_locked ? 'Unlock' : 'Lock'}
                    </button>
                    <button type="button" onClick={() => applyUserLifecycle(u.id, u.is_active ? 'suspend' : 'activate')} className="px-2 py-1 rounded border border-amber-200 text-amber-800 font-semibold">
                      {u.is_active ? 'Suspend' : 'Activate'}
                    </button>
                    <button type="button" onClick={() => applyUserLifecycle(u.id, 'revoke_sessions')} className="px-2 py-1 rounded border border-rose-200 text-rose-700 font-semibold">
                      Revoke Sessions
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

  if (mode === 'roles-permissions') {
    const togglePermissionKey = async (permKey) => {
      const current = rolePerms.filter((p) => p.granted).map((p) => p.permission_key);
      const next = current.includes(permKey) ? current.filter((k) => k !== permKey) : [...current, permKey];
      try {
        const res = await apiClient.put(`/system-admin/roles/${selectedRoleId}/permissions`, { permissionKeys: next });
        setRolePerms(res?.data?.permissions || []);
        setNotice({ type: 'success', message: 'Granular role permission updated & RBAC cache cleared.' });
      } catch (err) {
        setNotice({ type: 'error', message: err?.response?.data?.message || 'Permission change blocked' });
      }
    };

    const runCompare = async () => {
      if (!selectedRoleId || !compareRightId) return;
      const res = await apiClient.post('/system-admin/roles/compare', { leftRoleId: selectedRoleId, rightRoleId: compareRightId });
      setComparison(res?.data || null);
    };

    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="System Administration • RBAC Matrix"
          title="Granular Roles & Permissions Governance"
          subtitle="Enforced server-side on every protected API endpoint with immediate permission-cache invalidation and anti-escalation guards."
          actions={
            <div className="flex flex-wrap gap-2 text-xs">
              <select value={selectedRoleId || ''} onChange={(e) => setSelectedRoleId(Number(e.target.value))} className="px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold">
                {roles.map((r) => <option key={r.id} value={r.id}>{r.display_name || r.name} ({r.permissions_count})</option>)}
              </select>
              <select value={compareRightId || ''} onChange={(e) => setCompareRightId(Number(e.target.value))} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="">Compare with role...</option>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.display_name || r.name}</option>)}
              </select>
              {compareRightId && <button type="button" onClick={runCompare} className="px-3 py-2 rounded-lg bg-slate-900 text-white font-bold">Compare</button>}
            </div>
          }
        />
        <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />

        {comparison && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-xs">
            <div className="font-bold text-blue-900 mb-1">Role Comparison: {comparison.left.role.name} ({comparison.left.grantedKeys.length} perms) vs {comparison.right.role.name} ({comparison.right.grantedKeys.length} perms)</div>
            <div className="text-blue-800">Only in {comparison.left.role.name}: {comparison.left.grantedKeys.filter((k) => !comparison.right.grantedKeys.includes(k)).join(', ') || 'None'}</div>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Permission Key</th><th className="px-4 py-3">Module</th><th className="px-4 py-3">Description</th><th className="px-4 py-3 text-right">Granted</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rolePerms.map((p) => (
                <tr key={p.permission_key}>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{p.permission_key}</td>
                  <td className="px-4 py-3 font-semibold text-slate-600">{p.module_label}</td>
                  <td className="px-4 py-3 text-slate-500">{p.description}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => togglePermissionKey(p.permission_key)}
                      className={`px-3 py-1 rounded-lg font-bold text-[11px] ${p.granted ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-slate-100 text-slate-500'}`}
                    >
                      {p.granted ? 'ALLOWED' : 'DENIED'}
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

  if (mode === 'role-assignments') {
    const submitAssign = async (e) => {
      e.preventDefault();
      try {
        await apiClient.post('/system-admin/role-assignments', assignForm);
        setNotice({ type: 'success', message: 'Scoped role assignment created and audited.' });
        loadData();
      } catch (err) {
        setNotice({ type: 'error', message: err?.response?.data?.message || 'Assignment denied' });
      }
    };
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="System Administration • Access Scoping" title="Role Assignments & Branch/Department Scopes" subtitle="Assign primary, multi-role, branch-scoped, department-scoped, and time-limited temporary roles." />
        <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />

        <form onSubmit={submitAssign} className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <select required value={assignForm.userId} onChange={(e) => setAssignForm({ ...assignForm, userId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200">
            <option value="">Select User...</option>
            {(usersData.users || []).map((u) => <option key={u.id} value={u.id}>{u.email}</option>)}
          </select>
          <select required value={assignForm.roleId} onChange={(e) => setAssignForm({ ...assignForm, roleId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200">
            <option value="">Select Role...</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.display_name || r.name}</option>)}
          </select>
          <input type="number" placeholder="Branch ID (opt)" value={assignForm.branchId} onChange={(e) => setAssignForm({ ...assignForm, branchId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
          <input type="date" placeholder="Expires At (opt)" value={assignForm.expiresAt} onChange={(e) => setAssignForm({ ...assignForm, expiresAt: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-bold">Grant Scoped Role</button>
        </form>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Scope</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assignments.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{a.email}</td>
                  <td className="px-4 py-3 uppercase text-blue-700 font-semibold">{a.role_name} {a.is_primary ? '• PRIMARY' : ''}</td>
                  <td className="px-4 py-3 text-slate-600">{[a.branch_name, a.department_name, a.academic_year_name].filter(Boolean).join(' / ') || 'Institution-wide'}</td>
                  <td className="px-4 py-3 text-slate-500">{a.expires_at ? formatDate(a.expires_at) : 'Permanent'}</td>
                  <td className="px-4 py-3 text-right">
                    {a.is_active && (
                      <button type="button" onClick={() => apiClient.delete(`/system-admin/role-assignments/${a.id}`).then(loadData)} className="px-2.5 py-1 rounded border border-rose-200 text-rose-700 font-semibold">Revoke</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'invitations') {
    const sendInvite = async (e) => {
      e.preventDefault();
      try {
        await apiClient.post('/system-admin/invitations', invForm);
        setNotice({ type: 'success', message: `Cryptographic single-use onboarding invitation sent to ${invForm.email}.` });
        setInvForm({ email: '', fullName: '', roleName: 'faculty' });
        loadData();
      } catch (err) {
        setNotice({ type: 'error', message: err?.response?.data?.message || 'Invitation failed' });
      }
    };
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="System Administration • Onboarding" title="User Invitations & Secure Onboarding" subtitle="Dispatches single-use SHA-256 hashed activation links without storing plaintext tokens." />
        <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />
        <form onSubmit={sendInvite} className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <input required type="email" placeholder="Invitee Email" value={invForm.email} onChange={(e) => setInvForm({ ...invForm, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
          <input required placeholder="Full Name" value={invForm.fullName} onChange={(e) => setInvForm({ ...invForm, fullName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
          <select value={invForm.roleName} onChange={(e) => setInvForm({ ...invForm, roleName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200">
            <option value="faculty">Faculty</option><option value="principal">Principal</option>
            <option value="accountant">Accountant</option><option value="admission_staff">Admission Staff</option>
            <option value="student">Student</option><option value="parent">Parent</option>
          </select>
          <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold">Send Onboarding Invite</button>
        </form>
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Recipient</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invitations.map((i) => (
                <tr key={i.id}>
                  <td className="px-4 py-3"><div className="font-bold text-slate-900">{i.full_name}</div><div className="text-[11px] text-slate-500">{i.email}</div></td>
                  <td className="px-4 py-3 uppercase font-semibold text-blue-700">{i.role_name}</td>
                  <td className="px-4 py-3 uppercase font-bold">{i.status}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(i.expires_at)}</td>
                  <td className="px-4 py-3 text-right">
                    {i.status === 'pending' && <button type="button" onClick={() => apiClient.post(`/system-admin/invitations/${i.id}/cancel`).then(loadData)} className="px-2.5 py-1 rounded border border-rose-200 text-rose-700 font-semibold">Cancel</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Sessions & Devices OR Security Policies
  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow={`System Administration • ${mode === 'sessions' ? 'Sessions & Devices' : 'Authentication & Security'}`}
        title={mode === 'sessions' ? 'Active Login Sessions & Device History' : 'Authentication, Password & Lockout Policies'}
        subtitle={mode === 'sessions' ? 'Revoke individual sessions immediately on the backend (raw tokens never exposed).' : 'Live security policies and failed authentication audit monitoring.'}
      />
      <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />

      {mode === 'security' && (
        <div className="space-y-3">
          {secPolicies.map((sp) => (
            <div key={sp.key} className="bg-white border border-slate-200 rounded-2xl p-4 text-xs">
              <div className="font-bold text-slate-900">{sp.label}</div>
              <p className="text-slate-600 mt-0.5">{sp.description}</p>
              <pre className="mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] overflow-x-auto">{JSON.stringify(sp.value_json, null, 2)}</pre>
            </div>
          ))}
        </div>
      )}

      {mode === 'sessions' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Device / IP</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3 text-right">Revoke</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{s.email} <span className="text-[10px] uppercase text-blue-700">({s.role_name})</span></td>
                  <td className="px-4 py-3 text-slate-600">{s.device_name || 'Web Session'} • {s.ip_address || '—'}</td>
                  <td className="px-4 py-3 uppercase font-bold">{s.is_revoked ? <span className="text-rose-700">revoked</span> : <span className="text-emerald-700">active</span>}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(s.expires_at)}</td>
                  <td className="px-4 py-3 text-right">
                    {!s.is_revoked && <button type="button" onClick={() => apiClient.post(`/system-admin/sessions/${s.id}/revoke`).then(loadData)} className="px-2.5 py-1 rounded border border-rose-200 text-rose-700 font-semibold">Revoke</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <div className="p-4 border-b border-slate-200 text-sm font-bold text-slate-900">Authentication & Security Event Stream</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
            <tr><th className="px-4 py-3">Event</th><th className="px-4 py-3">Account</th><th className="px-4 py-3">IP Address</th><th className="px-4 py-3">Timestamp</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loginEvents.map((ev) => (
              <tr key={ev.id}>
                <td className="px-4 py-3 font-bold text-slate-900">{ev.event_type}</td>
                <td className="px-4 py-3">{ev.email || ev.details?.identifier || 'Unknown'}</td>
                <td className="px-4 py-3 text-slate-500">{ev.ip_address || '—'}</td>
                <td className="px-4 py-3 text-slate-500">{formatDate(ev.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default SystemAdminUsersAccessPage;
