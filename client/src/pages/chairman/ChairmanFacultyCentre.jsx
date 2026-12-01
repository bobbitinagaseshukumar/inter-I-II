import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Users, UserPlus, Search, BookOpen, Shield, KeyRound } from 'lucide-react';
import apiClient from '../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from './ChairmanShared';

export const ChairmanFacultyCentre = ({ mode = 'all' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [faculty, setFaculty] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [branches, setBranches] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const [facForm, setFacForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    employee_id: '',
    phone: '',
    qualification: 'M.Sc., B.Ed.',
    department_id: '',
    designation: 'Lecturer',
    joining_date: new Date().toISOString().slice(0, 10),
    address: '',
    role_name: 'faculty',
  });

  const [assignForm, setAssignForm] = useState({
    section_id: '',
    subject_id: '',
    faculty_id: '',
    weekly_hours: 6,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [facRes, bRes, sRes, subRes] = await Promise.allSettled([
        apiClient.get('/chairman-control/faculty'),
        apiClient.get('/academics/branches'),
        apiClient.get('/academics/sections'),
        apiClient.get('/academics/subjects'),
      ]);
      if (facRes.status === 'fulfilled' && facRes.value?.data) {
        setFaculty(facRes.value.data.faculty || []);
        setDepartments(facRes.value.data.departments || []);
        setAssignments(facRes.value.data.assignments || []);
      }
      if (bRes.status === 'fulfilled') setBranches(bRes.value?.data || []);
      if (sRes.status === 'fulfilled') setSections(sRes.value?.data || []);
      if (subRes.status === 'fulfilled') setSubjects(subRes.value?.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddFaculty = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/chairman-control/faculty', facForm);
      setNotice({ type: 'success', message: `${facForm.first_name} ${facForm.last_name} added with ${facForm.role_name} portal login.` });
      setFacForm({ first_name: '', last_name: '', email: '', password: '', employee_id: '', phone: '', qualification: 'M.Sc., B.Ed.', department_id: '', designation: 'Lecturer', joining_date: new Date().toISOString().slice(0, 10), address: '', role_name: 'faculty' });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to add faculty member.' });
    }
  };

  const handleAssignSubject = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/academics/faculty-assignments', {
        section_id: Number(assignForm.section_id),
        subject_id: Number(assignForm.subject_id),
        faculty_id: Number(assignForm.faculty_id),
        weekly_hours: Number(assignForm.weekly_hours || 6),
      });
      setNotice({ type: 'success', message: 'Subject & Section allocated to faculty member.' });
      setAssignForm({ section_id: '', subject_id: '', faculty_id: '', weekly_hours: 6 });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Allocation conflict or invalid selection.' });
    }
  };

  const handleAccountAction = async (userId, action) => {
    if (!userId) return;
    try {
      await apiClient.post(`/admin/accounts/${userId}/${action}`);
      setNotice({ type: 'success', message: `Account action "${action}" executed cleanly.` });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Action failed.' });
    }
  };

  const filteredFaculty = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faculty.filter((f) => {
      const name = String(f.full_name || `${f.first_name || ''} ${f.last_name || ''}`).toLowerCase();
      const matchesQ = !q || name.includes(q) || String(f.email || '').toLowerCase().includes(q) || String(f.employee_id || '').toLowerCase().includes(q);
      const matchesDept = !deptFilter || String(f.department_id || '') === String(deptFilter);
      return matchesQ && matchesDept;
    });
  }, [faculty, search, deptFilter]);

  if (mode === 'add') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Faculty & Staff Management • Part 8"
          title="Add Faculty / HOD / Staff Member"
          subtitle="Create official employee profiles with qualification, designation, department, and role-based portal credentials."
          actions={
            <Link to="/dashboard/chairman/faculty" className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700">
              Back to Faculty Directory
            </Link>
          }
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        <form onSubmit={handleAddFaculty} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div><label className="font-semibold text-slate-700 block mb-1">First Name *</label><input required value={facForm.first_name} onChange={(e) => setFacForm({ ...facForm, first_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Last Name *</label><input required value={facForm.last_name} onChange={(e) => setFacForm({ ...facForm, last_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Official Email *</label><input type="email" required value={facForm.email} onChange={(e) => setFacForm({ ...facForm, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Initial Password *</label><input required minLength={6} placeholder="Faculty@123" value={facForm.password} onChange={(e) => setFacForm({ ...facForm, password: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Employee ID</label><input placeholder="FAC-2026-01" value={facForm.employee_id} onChange={(e) => setFacForm({ ...facForm, employee_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Phone</label><input value={facForm.phone} onChange={(e) => setFacForm({ ...facForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Qualification</label><input value={facForm.qualification} onChange={(e) => setFacForm({ ...facForm, qualification: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Designation</label><input value={facForm.designation} onChange={(e) => setFacForm({ ...facForm, designation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Department</label>
              <select value={facForm.department_id} onChange={(e) => setFacForm({ ...facForm, department_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="">General / Unassigned</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">System Portal Role</label>
              <select value={facForm.role_name} onChange={(e) => setFacForm({ ...facForm, role_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="faculty">Faculty / Lecturer</option>
                <option value="principal">Principal</option>
                <option value="admin_staff">Admin Staff</option>
                <option value="admission_staff">Admissions Officer</option>
              </select>
            </div>
            <div><label className="font-semibold text-slate-700 block mb-1">Joining Date</label><input type="date" value={facForm.joining_date} onChange={(e) => setFacForm({ ...facForm, joining_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Address</label><input value={facForm.address} onChange={(e) => setFacForm({ ...facForm, address: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-2">
              <UserPlus className="w-4 h-4" /> Create Faculty Account
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (mode === 'assignments') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Faculty & Staff Management • Part 8"
          title="Subject & Section Teaching Assignments"
          subtitle="Assign lecturers to subjects and class sections cleanly without duplicate or conflicting allocations."
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        <form onSubmit={handleAssignSubject} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Faculty Member *</label>
            <select required value={assignForm.faculty_id} onChange={(e) => setAssignForm({ ...assignForm, faculty_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Select faculty...</option>
              {faculty.map((f) => <option key={f.id} value={f.id}>{f.full_name || `${f.first_name} ${f.last_name}`}</option>)}
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Section *</label>
            <select required value={assignForm.section_id} onChange={(e) => setAssignForm({ ...assignForm, section_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Select section...</option>
              {sections.map((s) => <option key={s.id} value={s.id}>{s.branch_code} — {s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Subject *</label>
            <select required value={assignForm.subject_id} onChange={(e) => setAssignForm({ ...assignForm, subject_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Select subject...</option>
              {subjects.map((sub) => <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>)}
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Weekly Hours</label>
            <input type="number" min={1} max={30} value={assignForm.weekly_hours} onChange={(e) => setAssignForm({ ...assignForm, weekly_hours: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">Assign Class</button>
        </form>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Section</th><th className="px-4 py-3">Weekly Load</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assignments.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No teaching allocations recorded yet.</td></tr>
              ) : assignments.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{a.faculty_name}</td>
                  <td className="px-4 py-3 text-slate-700">{a.subject_name}</td>
                  <td className="px-4 py-3 text-slate-600">{a.section_name}</td>
                  <td className="px-4 py-3 font-mono">{a.weekly_hours || 6} hrs/wk</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Faculty & Staff Management • Part 8"
        title="Faculty & Institutional Staff Directory"
        subtitle="Inspect teaching faculty, designations, portal account status, and perform instant password resets or suspensions."
        actions={
          <div className="flex items-center gap-2">
            <ExportCsvButton
              filename="faculty-directory.csv"
              columns={[
                { key: 'full_name', label: 'Name' },
                { key: 'employee_id', label: 'Employee ID' },
                { key: 'designation', label: 'Designation' },
                { key: 'email', label: 'Email' },
                { key: 'department_name', label: 'Department' },
              ]}
              rows={filteredFaculty}
            />
            <Link to="/dashboard/chairman/faculty/add" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
              <UserPlus className="w-4 h-4" /> Add Faculty
            </Link>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input placeholder="Search faculty by name, email, or employee ID..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200" />
        </div>
        <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="">All Departments ({departments.length})</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
            <tr><th className="px-4 py-3">Faculty Member</th><th className="px-4 py-3">Department & Designation</th><th className="px-4 py-3">Qualification</th><th className="px-4 py-3">Account</th><th className="px-4 py-3 text-right">Governance</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Loading faculty roster...</td></tr>
            ) : filteredFaculty.map((f) => (
              <tr key={f.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900">{f.full_name || `${f.first_name || ''} ${f.last_name || ''}`}</div>
                  <div className="text-[11px] text-slate-500">{f.email} • {f.employee_id}</div>
                </td>
                <td className="px-4 py-3 text-slate-700">{f.designation || 'Lecturer'} {f.department_name ? `• ${f.department_name}` : ''}</td>
                <td className="px-4 py-3 text-slate-600">{f.qualification || 'Postgraduate'}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${f.is_suspended ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                    {f.is_suspended ? 'suspended' : 'active'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-1.5">
                  {f.user_id && (
                    <>
                      <button type="button" onClick={() => handleAccountAction(f.user_id, 'send-password-reset')} className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1">
                        <KeyRound className="w-3 h-3" /> Reset PW
                      </button>
                      <button type="button" onClick={() => handleAccountAction(f.user_id, f.is_suspended ? 'reactivate' : 'suspend')} className="px-2 py-1 rounded border border-amber-200 hover:bg-amber-50 text-amber-800 font-semibold">
                        <Shield className="w-3 h-3 inline mr-1" />{f.is_suspended ? 'Activate' : 'Suspend'}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ChairmanFacultyCentre;
