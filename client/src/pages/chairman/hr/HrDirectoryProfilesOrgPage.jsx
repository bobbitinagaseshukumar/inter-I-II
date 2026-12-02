import React, { useState, useEffect, useCallback } from 'react';
import { Users, PlusCircle, Building, Layers } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const PROFILE_TABS = [
  'Overview', 'Personal', 'Employment', 'Assignments', 'Qualifications', 'Experience',
  'Documents', 'Attendance', 'Leave', 'Workload', 'Salary', 'Performance',
  'Training', 'Promotions', 'Transfers', 'Disciplinary', 'Resignation/Exit', 'History',
];

export default function HrDirectoryProfilesOrgPage({ mode = 'directory' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ categories: [], designations: [], departments: [], branches: [] });
  const [employees, setEmployees] = useState([]);
  const [searchQ, setSearchQ] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [profileData, setProfileData] = useState(null);
  const [activeTab, setActiveTab] = useState('Overview');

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
        apiClient.get(`/hr/v2/employees?q=${encodeURIComponent(searchQ)}${deptFilter ? `&departmentId=${deptFilter}` : ''}`),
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
  }, [searchQ, deptFilter, toast]);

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
            <div className="flex flex-wrap gap-2 text-sm">
              <input placeholder="Search name, ID, email..." value={searchQ} onChange={(e) => setSearchQ(e.target.value)} className="border rounded-lg px-3 py-1.5" />
              <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="border rounded-lg px-3 py-1.5">
                <option value="">All Departments</option>
                {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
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
            <pre className="text-xs bg-slate-50 p-3 rounded-lg border overflow-x-auto max-h-64">
              {JSON.stringify(
                activeTab === 'Overview' || activeTab === 'Personal' || activeTab === 'Employment' ? profileData.profile
                  : activeTab === 'Assignments' ? { dept: profileData.department_assignments, branch: profileData.branch_assignments }
                    : activeTab === 'Qualifications' ? profileData.qualifications
                      : activeTab === 'Experience' ? profileData.experience
                        : activeTab === 'Documents' ? profileData.documents
                          : activeTab === 'Attendance' ? profileData.attendance
                            : activeTab === 'Leave' ? profileData.leaves
                              : activeTab === 'Salary' ? profileData.salary_versions
                                : activeTab === 'Performance' ? profileData.performance_reviews
                                  : activeTab === 'Training' ? profileData.training
                                    : activeTab === 'Promotions' ? profileData.promotions
                                      : activeTab === 'Transfers' ? profileData.transfers
                                        : activeTab === 'Disciplinary' ? profileData.disciplinary_cases
                                          : activeTab === 'Resignation/Exit' ? profileData.exit_clearance
                                            : profileData.status_history,
                null,
                2
              )}
            </pre>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
