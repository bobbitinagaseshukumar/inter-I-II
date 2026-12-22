import React, { useState, useEffect, useCallback } from 'react';
import { Users, PlusCircle, Building, Layers, Download } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const PROFILE_TABS = [
  'Overview', 'Personal', 'Employment', 'Assignments', 'Qualifications', 'Experience',
  'Documents', 'Attendance', 'Leave', 'Workload', 'Salary', 'Performance',
  'Training', 'Promotions', 'Transfers', 'Disciplinary', 'Resignation/Exit', 'History',
];

const sanitizeCsvCell = (val) => {
  const s = String(val ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

const DAYS_SHORT = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun' };

export default function HrDirectoryProfilesOrgPage({ mode = 'directory' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ categories: [], designations: [], departments: [], branches: [] });
  const [employees, setEmployees] = useState([]);
  const [searchQ, setSearchQ] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [profileData, setProfileData] = useState(null);
  const [activeTab, setActiveTab] = useState('Overview');
  const [statusUpdate, setStatusUpdate] = useState({ new_status: 'Active', reason: '' });

  const [empForm, setEmpForm] = useState({
    full_name: '', official_email: '', contact_phone: '', employee_scope: 'non_teaching',
    category_id: '', designation_id: '', designation_title: 'Staff', department_id: '', branch_id: '',
    employment_type: 'Permanent', employment_status: 'Active', highest_qualification: '', institution: '',
  });
  const [catForm, setCatForm] = useState({ code: '', name: '', is_teaching: false });
  const [desigForm, setDesigForm] = useState({ code: '', name: '', grade_level: 'Level-1' });
  const [deptForm, setDeptForm] = useState({ code: '', name: '', branch_id: '', contact_phone: '', contact_email: '' });
  const [asgnForm, setAsgnForm] = useState({ employee_id: '', department_id: '', branch_id: '', is_primary: true, assignment_reason: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, emRes] = await Promise.all([
        apiClient.get('/hr/v2/reference-options'),
        apiClient.get('/hr/v2/employees', {
          params: {
            q: searchQ || undefined,
            departmentId: deptFilter || undefined,
            branchId: branchFilter || undefined,
            scope: scopeFilter || undefined,
            employmentType: typeFilter || undefined,
            status: statusFilter || undefined,
          },
        }),
      ]);
      const rf = rfRes.data?.data || { categories: [], designations: [], departments: [], branches: [] };
      const list = emRes.data?.data || [];
      setRefs(rf);
      setEmployees(list);
      setEmpForm((p) => ({
        ...p,
        category_id: p.category_id || rf.categories?.[0]?.id || '',
        designation_id: p.designation_id || rf.designations?.[0]?.id || '',
        department_id: p.department_id || rf.departments?.[0]?.id || '',
        branch_id: p.branch_id || rf.branches?.[0]?.id || '',
      }));
      setAsgnForm((p) => ({
        ...p,
        employee_id: p.employee_id || list[0]?.id || '',
        department_id: p.department_id || rf.departments?.[0]?.id || '',
        branch_id: p.branch_id || rf.branches?.[0]?.id || '',
      }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load employee directory');
    }
  }, [searchQ, deptFilter, branchFilter, scopeFilter, typeFilter, statusFilter, toast]);

  const exportDirectoryCsv = () => {
    if (!employees.length) return toast?.error('No employees to export');
    const headers = ['Employee ID', 'Name', 'Email', 'Phone', 'Scope', 'Designation', 'Department', 'Branch', 'Type', 'Joining Date', 'Status'];
    const lines = [
      headers.join(','),
      ...employees.map((e) => [
        e.employee_code, e.full_name, e.official_email || '', e.contact_phone || '',
        e.employee_scope, e.designation_title, e.department_name || '', e.branch_name || '',
        e.employment_type, String(e.joining_date || '').slice(0, 10), e.employment_status,
      ].map(sanitizeCsvCell).join(',')),
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
    a.download = `hr_employee_directory_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const handleStatusChange = async (e) => {
    e.preventDefault();
    if (!selectedEmpId || !statusUpdate.reason.trim()) return;
    try {
      await apiClient.post(`/hr/v2/employees/${selectedEmpId}/status`, statusUpdate);
      toast?.success(`Employee status updated to ${statusUpdate.new_status}.`);
      setStatusUpdate((p) => ({ ...p, reason: '' }));
      openProfile(selectedEmpId);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to update employee status');
    }
  };

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openProfile = async (empId) => {
    setSelectedEmpId(empId);
    try {
      const res = await apiClient.get(`/hr/v2/employees/${empId}`);
      setProfileData(res.data?.data || null);
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Unable to inspect full employee profile');
    }
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/employees', {
        ...empForm,
        category_id: empForm.category_id || null,
        designation_id: empForm.designation_id || null,
        department_id: empForm.department_id || null,
        branch_id: empForm.branch_id || null,
      });
      toast?.success('Employee registered cleanly in canonical HR directory.');
      setEmpForm((p) => ({ ...p, full_name: '', official_email: '', contact_phone: '', highest_qualification: '', institution: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Employee creation rejected');
    }
  };

  const submitCat = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/categories', catForm);
      toast?.success('Employee category saved.');
      setCatForm({ code: '', name: '', is_teaching: false });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save category');
    }
  };

  const submitDesig = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/designations', desigForm);
      toast?.success('Designation saved.');
      setDesigForm({ code: '', name: '', grade_level: 'Level-1' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save designation');
    }
  };

  const submitDept = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/departments', { ...deptForm, branch_id: deptForm.branch_id || null });
      toast?.success('Canonical department updated cleanly.');
      setDeptForm({ code: '', name: '', branch_id: '', contact_phone: '', contact_email: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Department save failed');
    }
  };

  const submitAssign = async (type) => {
    try {
      await apiClient.post(`/hr/v2/assignments/${type}`, {
        employee_id: asgnForm.employee_id,
        department_id: type === 'department' ? asgnForm.department_id : null,
        branch_id: type === 'branch' ? asgnForm.branch_id : null,
        is_primary: asgnForm.is_primary,
        assignment_reason: asgnForm.assignment_reason || 'Institutional placement',
      });
      toast?.success(`${type} assignment saved (history preserved).`);
      if (selectedEmpId) openProfile(selectedEmpId);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Assignment update failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-600" />
            Employee Directory, 360° Profiles, Categories, Departments & Assignments ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            Unified campus HR directory synced 1:1 with canonical Faculty & Staff accounts (never exposing private bank/ID secrets in lists).
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleCreateEmployee} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><PlusCircle className="w-4 h-4 text-indigo-600" /> Register New Employee / Link Faculty</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Full Name" value={empForm.full_name} onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required type="email" placeholder="Official Email" value={empForm.official_email} onChange={(e) => setEmpForm({ ...empForm, official_email: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Contact Phone" value={empForm.contact_phone} onChange={(e) => setEmpForm({ ...empForm, contact_phone: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={empForm.employee_scope} onChange={(e) => setEmpForm({ ...empForm, employee_scope: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="teaching">Teaching Faculty</option>
                <option value="non_teaching">Non-Teaching Staff</option>
                <option value="administrative">Administrative Staff</option>
                <option value="management">Management</option>
              </select>
              <select value={empForm.department_id} onChange={(e) => setEmpForm({ ...empForm, department_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Department</option>
                {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select value={empForm.branch_id} onChange={(e) => setEmpForm({ ...empForm, branch_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Branch</option>
                {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <input placeholder="Designation Title" value={empForm.designation_title} onChange={(e) => setEmpForm({ ...empForm, designation_title: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={empForm.employment_type} onChange={(e) => setEmpForm({ ...empForm, employment_type: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="Permanent">Permanent</option>
                <option value="Contract">Contract</option>
                <option value="Temporary">Temporary</option>
                <option value="Visiting Faculty">Visiting Faculty</option>
                <option value="Part-time">Part-time</option>
                <option value="Probationary">Probationary</option>
              </select>
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Create Employee Record</button>
          </form>

          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2 text-sm">
              <h2 className="font-semibold text-slate-900 flex items-center gap-2"><Building className="w-4 h-4 text-emerald-600" /> History-Preserving Dept & Branch Assignment</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select value={asgnForm.employee_id} onChange={(e) => setAsgnForm({ ...asgnForm, employee_id: e.target.value })} className="border rounded-lg px-2 py-1.5">
                  <option value="">Select Employee</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.employee_code} - {e.full_name}</option>)}
                </select>
                <input placeholder="Reason for placement" value={asgnForm.assignment_reason} onChange={(e) => setAsgnForm({ ...asgnForm, assignment_reason: e.target.value })} className="border rounded-lg px-2 py-1.5" />
                <select value={asgnForm.department_id} onChange={(e) => setAsgnForm({ ...asgnForm, department_id: e.target.value })} className="border rounded-lg px-2 py-1.5">
                  {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                <select value={asgnForm.branch_id} onChange={(e) => setAsgnForm({ ...asgnForm, branch_id: e.target.value })} className="border rounded-lg px-2 py-1.5">
                  {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => submitAssign('department')} className="px-3 py-1.5 bg-emerald-600 text-white rounded text-xs font-medium">Assign Department</button>
                <button type="button" onClick={() => submitAssign('branch')} className="px-3 py-1.5 bg-sky-600 text-white rounded text-xs font-medium">Assign Branch</button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <form onSubmit={submitCat} className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm space-y-2 text-xs">
                <div className="font-semibold text-slate-800 flex items-center gap-1"><Layers className="w-3.5 h-3.5" /> Add Category</div>
                <input required placeholder="Code" value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} className="w-full border rounded px-2 py-1" />
                <input required placeholder="Category Name" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="w-full border rounded px-2 py-1" />
                <button type="submit" className="w-full py-1 bg-slate-800 text-white rounded">Save</button>
              </form>

              <form onSubmit={submitDesig} className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm space-y-2 text-xs">
                <div className="font-semibold text-slate-800">Add Designation</div>
                <input required placeholder="Code" value={desigForm.code} onChange={(e) => setDesigForm({ ...desigForm, code: e.target.value })} className="w-full border rounded px-2 py-1" />
                <input required placeholder="Title" value={desigForm.name} onChange={(e) => setDesigForm({ ...desigForm, name: e.target.value })} className="w-full border rounded px-2 py-1" />
                <button type="submit" className="w-full py-1 bg-slate-800 text-white rounded">Save</button>
              </form>

              <form onSubmit={submitDept} className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm space-y-2 text-xs">
                <div className="font-semibold text-slate-800">Add Department</div>
                <input required placeholder="Code" value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} className="w-full border rounded px-2 py-1" />
                <input required placeholder="Department Name" value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} className="w-full border rounded px-2 py-1" />
                <button type="submit" className="w-full py-1 bg-slate-800 text-white rounded">Save</button>
              </form>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto space-y-3">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h2 className="font-semibold text-slate-900">Employee Directory ({employees.length})</h2>
            <button onClick={exportDirectoryCsv} className="inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 text-xs">
            <input placeholder="Search name, ID, email..." value={searchQ} onChange={(e) => setSearchQ(e.target.value)} className="border rounded-lg px-3 py-2" />
            <select value={scopeFilter} onChange={(e) => setScopeFilter(e.target.value)} className="border rounded-lg px-2 py-2 bg-white">
              <option value="">All Scopes</option>
              <option value="teaching">Teaching Faculty</option>
              <option value="non_teaching">Non-Teaching Staff</option>
              <option value="administrative">Administrative</option>
              <option value="management">Management</option>
            </select>
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="border rounded-lg px-2 py-2 bg-white">
              <option value="">All Departments</option>
              {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="border rounded-lg px-2 py-2 bg-white">
              <option value="">All Branches</option>
              {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="border rounded-lg px-2 py-2 bg-white">
              <option value="">All Types</option>
              {['Permanent', 'Contract', 'Temporary', 'Visiting Faculty', 'Part-time', 'Probationary'].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded-lg px-2 py-2 bg-white">
              <option value="">All Statuses</option>
              {['Active', 'Probation', 'On Leave', 'Inactive', 'Suspended', 'Resigned', 'Retired', 'Terminated'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="py-2 px-3">Emp ID</th>
                <th className="py-2 px-3">Name & Email</th>
                <th className="py-2 px-3">Category / Designation</th>
                <th className="py-2 px-3">Dept / Branch</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((e) => (
                <tr key={e.id}>
                  <td className="py-2 px-3 font-mono text-xs">{e.employee_code}</td>
                  <td className="py-2 px-3"><div className="font-medium text-slate-900">{e.full_name}</div><div className="text-xs text-slate-500">{e.official_email}</div></td>
                  <td className="py-2 px-3 text-xs">{e.category_name || e.employee_scope} · {e.designation_title}</td>
                  <td className="py-2 px-3 text-xs">{e.department_name || '—'} · {e.branch_name || '—'}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{e.employment_status}</span></td>
                  <td className="py-2 px-3">
                    <button onClick={() => openProfile(e.id)} className="px-2.5 py-1 bg-indigo-600 text-white rounded text-xs">Inspect 360°</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {profileData && (
          <div className="bg-white rounded-xl border border-indigo-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                360° Employee Profile: {profileData.profile?.full_name} ({profileData.profile?.employee_code})
              </h2>
              <span className="text-xs px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 font-semibold">{profileData.profile?.employment_status}</span>
            </div>
            <div className="flex flex-wrap gap-1.5 border-b pb-2">
              {PROFILE_TABS.map((t) => (
                <button
                  key={t}
                  onClick={() => setActiveTab(t)}
                  className={`px-2.5 py-1 rounded text-xs font-medium ${activeTab === t ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <form onSubmit={handleStatusChange} className="flex flex-wrap items-center gap-2 bg-slate-50 border rounded-lg p-3 text-xs">
              <span className="font-semibold text-slate-700">Employment Status Action:</span>
              <select value={statusUpdate.new_status} onChange={(e) => setStatusUpdate((p) => ({ ...p, new_status: e.target.value }))} className="border rounded px-2 py-1 bg-white">
                {['Active', 'Probation', 'On Leave', 'Inactive', 'Suspended', 'Resigned', 'Retired', 'Terminated'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <input required minLength={3} placeholder="Reason (required for audit log)" value={statusUpdate.reason} onChange={(e) => setStatusUpdate((p) => ({ ...p, reason: e.target.value }))} className="border rounded px-2.5 py-1 flex-1 min-w-[200px] bg-white" />
              <button type="submit" className="px-3 py-1 bg-slate-900 text-white rounded font-medium">Update Status</button>
            </form>

            {['Overview', 'Personal', 'Employment'].includes(activeTab) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                {[
                  ['Employee ID', profileData.profile?.employee_code],
                  ['Full Name', profileData.profile?.full_name],
                  ['Scope / Category', `${profileData.profile?.employee_scope || '—'} · ${profileData.profile?.category_name || '—'}`],
                  ['Designation', profileData.profile?.designation_title || '—'],
                  ['Department', profileData.profile?.department_name || '—'],
                  ['Branch', profileData.profile?.branch_name || '—'],
                  ['Employment Type', profileData.profile?.employment_type || '—'],
                  ['Joining Date', String(profileData.profile?.joining_date || '').slice(0, 10) || '—'],
                  ['Date of Birth', String(profileData.profile?.date_of_birth || '').slice(0, 10) || '—'],
                  ['Gender / Blood Group', `${profileData.profile?.gender || '—'} / ${profileData.profile?.blood_group || '—'}`],
                  ['Official Email', profileData.profile?.official_email || '—'],
                  ['Contact Phone', profileData.profile?.contact_phone || '—'],
                  ['Emergency Contact', profileData.profile?.emergency_contact || '—'],
                  ['Residential Address', profileData.profile?.residential_address || '—'],
                  ['Login Account', profileData.profile?.user_id ? `${profileData.profile?.system_role || 'user'} (${profileData.profile?.login_active ? 'Active' : 'Suspended'})` : 'Not Linked'],
                ].map(([label, val]) => (
                  <div key={label} className="p-3 rounded-lg border bg-slate-50">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">{label}</div>
                    <div className="text-slate-900 font-medium mt-0.5 break-words">{val}</div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'Assignments' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <h3 className="font-semibold text-slate-700 mb-2">Department History ({profileData.department_assignments?.length || 0})</h3>
                  {(profileData.department_assignments || []).map((a) => (
                    <div key={a.id} className="p-2 border-b">{a.department_name} · From {String(a.effective_date || '').slice(0, 10)} {a.is_active ? '(Active)' : '(Ended)'}</div>
                  ))}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-700 mb-2">Branch History ({profileData.branch_assignments?.length || 0})</h3>
                  {(profileData.branch_assignments || []).map((a) => (
                    <div key={a.id} className="p-2 border-b">{a.branch_name} · From {String(a.effective_date || '').slice(0, 10)} {a.is_active ? '(Active)' : '(Ended)'}</div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'Workload' && (
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase"><tr><th className="py-2 px-2">Day</th><th className="py-2 px-2">Period</th><th className="py-2 px-2">Subject</th><th className="py-2 px-2">Section</th><th className="py-2 px-2">Room</th></tr></thead>
                  <tbody className="divide-y">
                    {(profileData.workload_slots || []).map((w) => (
                      <tr key={w.id}><td className="py-1.5 px-2">{DAYS_SHORT[w.day_of_week] || w.day_of_week}</td><td className="py-1.5 px-2">{w.period_name || `P${w.period_number}`} ({String(w.start_time || '').slice(0, 5)}–{String(w.end_time || '').slice(0, 5)})</td><td className="py-1.5 px-2">{w.subject_code} — {w.subject_name}</td><td className="py-1.5 px-2">{w.section_code}</td><td className="py-1.5 px-2">{w.room_number || 'TBA'}</td></tr>
                    ))}
                    {!(profileData.workload_slots || []).length && <tr><td colSpan={5} className="py-4 text-center text-slate-400">No timetable classes currently assigned.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'Salary' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <h3 className="font-semibold text-slate-700 mb-2">Salary Structure Versions ({profileData.salary_versions?.length || 0})</h3>
                  {(profileData.salary_versions || []).map((s) => (
                    <div key={s.id} className="p-2.5 border rounded-lg mb-2 bg-slate-50">
                      <div className="font-bold">v{s.version_number} · {s.salary_grade} ({s.approval_status}) {s.is_active ? '· ACTIVE' : ''}</div>
                      <div>Basic ₹{Number(s.basic_pay || 0).toLocaleString()} · Gross ₹{Number(s.gross_salary || 0).toLocaleString()} · Net ₹{Number(s.net_salary || 0).toLocaleString()}</div>
                    </div>
                  ))}
                  {!(profileData.salary_versions || []).length && <p className="text-slate-400">No salary structure visible.</p>}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-700 mb-2">Issued Payslips ({profileData.payslips?.length || 0})</h3>
                  {(profileData.payslips || []).map((ps) => (
                    <div key={ps.id} className="p-2.5 border rounded-lg mb-2 bg-emerald-50/50 border-emerald-200">
                      <div className="font-bold">{ps.payroll_month} · {ps.payslip_number}</div>
                      <div>Net ₹{Number(ps.net_payable || 0).toLocaleString()} · Status: <span className="uppercase font-semibold">{ps.payment_status}</span></div>
                    </div>
                  ))}
                  {!(profileData.payslips || []).length && <p className="text-slate-400">No payslips issued yet.</p>}
                </div>
              </div>
            )}

            {!['Overview', 'Personal', 'Employment', 'Assignments', 'Workload', 'Salary'].includes(activeTab) && (
              <div className="space-y-1.5 text-xs max-h-64 overflow-y-auto">
                {(() => {
                  const list = activeTab === 'Qualifications' ? profileData.qualifications
                    : activeTab === 'Experience' ? profileData.experience
                      : activeTab === 'Documents' ? profileData.documents
                        : activeTab === 'Attendance' ? profileData.attendance
                          : activeTab === 'Leave' ? profileData.leaves
                            : activeTab === 'Performance' ? profileData.performance_reviews
                              : activeTab === 'Training' ? profileData.training
                                : activeTab === 'Promotions' ? profileData.promotions
                                  : activeTab === 'Transfers' ? profileData.transfers
                                    : activeTab === 'Disciplinary' ? profileData.disciplinary_cases
                                      : activeTab === 'Resignation/Exit' ? profileData.exit_clearance
                                        : profileData.status_history;
                  if (!list || !list.length) return <p className="text-slate-400 py-4 text-center">No records found in {activeTab}.</p>;
                  return list.map((row, idx) => (
                    <div key={row.id || idx} className="p-2.5 rounded-lg border bg-slate-50 flex flex-wrap justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        {row.degree_title || row.employer_name || row.document_title || row.review_period || row.title || row.to_designation_title || row.transfer_number || row.case_number || row.clearance_area || row.leave_type_code || row.new_status || String(row.attendance_date || '').slice(0, 10) || 'Record'}
                      </span>
                      <span className="text-slate-600">
                        {row.status || row.verification_status || row.final_status || row.rating_label || row.reason || row.institution || row.role_title || ''}
                        {row.overall_rating ? ` · ${row.overall_rating}/10` : ''}
                        {row.attendance_date ? ` · ${String(row.attendance_date).slice(0, 10)}` : ''}
                      </span>
                    </div>
                  ));
                })()}
              </div>
            )}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
