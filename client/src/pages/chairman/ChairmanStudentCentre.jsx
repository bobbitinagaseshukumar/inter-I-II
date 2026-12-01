import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserPlus,
  Search,
  Eye,
  X,
  ArrowRightLeft,
  CheckCircle2,
  Wallet,
  CalendarCheck,
  Award,
  FileText,
  MessageSquare,
} from 'lucide-react';
import apiClient from '../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from './ChairmanShared';
import { formatINR, formatDate } from '../../components/fees/feeUtils';

export const ChairmanStudentCentre = ({ mode = 'all' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [branches, setBranches] = useState([]);
  const [years, setYears] = useState([]);
  const [studyYears, setStudyYears] = useState([]);
  const [sections, setSections] = useState([]);
  const [transfers, setTransfers] = useState([]);

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');

  // Dossier Drawer
  const [dossierOpen, setDossierOpen] = useState(false);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossier, setDossier] = useState(null);
  const [dossierTab, setDossierTab] = useState('personal');

  // Add Student Form
  const [submitting, setSubmitting] = useState(false);
  const [studentForm, setStudentForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    phone: '',
    date_of_birth: '',
    gender: 'Male',
    admission_number: '',
    roll_number: '',
    academic_year_id: '',
    branch_id: '',
    year_id: '',
    section_id: '',
    address: '',
    previous_education: '',
    parent_name: '',
    parent_phone: '',
    parent_email: '',
    initial_fee_amount: '45000',
  });

  // Quick Section Transfer
  const [transferForm, setTransferForm] = useState({ student_id: '', section_id: '' });

  const loadMetadataAndStudents = useCallback(async () => {
    setLoading(true);
    try {
      const [stRes, bRes, yRes, syRes, sRes, trRes] = await Promise.allSettled([
        apiClient.get('/students?limit=250'),
        apiClient.get('/academics/branches'),
        apiClient.get('/academics/years'),
        apiClient.get('/academics/study-years'),
        apiClient.get('/academics/sections'),
        apiClient.get('/students/transfers'),
      ]);
      if (stRes.status === 'fulfilled') {
        const list = stRes.value?.data?.students || stRes.value?.data || [];
        setStudents(Array.isArray(list) ? list : []);
      }
      if (bRes.status === 'fulfilled') setBranches(bRes.value?.data || []);
      if (yRes.status === 'fulfilled') setYears(yRes.value?.data || []);
      if (syRes.status === 'fulfilled') setStudyYears(syRes.value?.data || []);
      if (sRes.status === 'fulfilled') setSections(sRes.value?.data || []);
      if (trRes.status === 'fulfilled') {
        const trList = trRes.value?.data?.transfers || trRes.value?.data || [];
        setTransfers(Array.isArray(trList) ? trList : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetadataAndStudents();
  }, [loadMetadataAndStudents]);

  const openDossier = async (studentId) => {
    setDossierOpen(true);
    setDossierLoading(true);
    setDossierTab('personal');
    try {
      const res = await apiClient.get(`/chairman-control/students/${studentId}/dossier`);
      if (res?.success && res.data) setDossier(res.data);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load student dossier.' });
      setDossierOpen(false);
    } finally {
      setDossierLoading(false);
    }
  };

  const handleCreateStudent = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...studentForm,
        academic_year_id: studentForm.academic_year_id || years.find((y) => y.is_current)?.id || null,
        initial_fee_amount: Number(studentForm.initial_fee_amount || 0),
      };
      await apiClient.post('/chairman-control/students', payload);
      setNotice({ type: 'success', message: `Student ${studentForm.first_name} ${studentForm.last_name} enrolled with login account, parent profile, and fee account.` });
      setStudentForm({
        first_name: '', last_name: '', email: '', password: '', phone: '', date_of_birth: '', gender: 'Male',
        admission_number: '', roll_number: '', academic_year_id: '', branch_id: '', year_id: '', section_id: '',
        address: '', previous_education: '', parent_name: '', parent_phone: '', parent_email: '', initial_fee_amount: '45000',
      });
      await loadMetadataAndStudents();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to enroll student.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSectionTransfer = async (e) => {
    e.preventDefault();
    if (!transferForm.student_id || !transferForm.section_id) return;
    try {
      await apiClient.post(`/academics/sections/${transferForm.section_id}/students`, {
        student_id: Number(transferForm.student_id),
      });
      setNotice({ type: 'success', message: 'Student transferred to new section successfully.' });
      setTransferForm({ student_id: '', section_id: '' });
      await loadMetadataAndStudents();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Transfer failed.' });
    }
  };

  const handleReviewTransfer = async (reqId, action) => {
    try {
      await apiClient.post(`/students/transfers/${reqId}/${action}`, { remarks: `Reviewed by Chairman` });
      setNotice({ type: 'success', message: `Transfer request ${action}.` });
      await loadMetadataAndStudents();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to process transfer request.' });
    }
  };

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((st) => {
      const name = String(st.full_name || `${st.first_name || ''} ${st.last_name || ''}`).toLowerCase();
      const roll = String(st.roll_number || '').toLowerCase();
      const adm = String(st.admission_number || '').toLowerCase();
      const email = String(st.email || '').toLowerCase();
      const matchesQ = !q || name.includes(q) || roll.includes(q) || adm.includes(q) || email.includes(q);
      const matchesBranch = !branchFilter || String(st.branch_id || '') === String(branchFilter);
      const matchesSection = !sectionFilter || String(st.section_id || '') === String(sectionFilter);
      return matchesQ && matchesBranch && matchesSection;
    });
  }, [students, search, branchFilter, sectionFilter]);

  // ==================== VIEW 1: ADD / ENROLL STUDENT ====================
  if (mode === 'add') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Student Management • Part 7"
          title="Enroll New Student"
          subtitle="Create a complete official student record with Parent/Guardian linkage, academic branch & section placement, initial fee account, and portal login."
          actions={
            <Link to="/dashboard/chairman/students" className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700">
              View Student Directory
            </Link>
          }
        />

        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        <form onSubmit={handleCreateStudent} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6 text-xs">
          <div>
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 mb-4">1. Personal & Portal Credentials</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">First Name *</label>
                <input required value={studentForm.first_name} onChange={(e) => setStudentForm({ ...studentForm, first_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Last Name *</label>
                <input required value={studentForm.last_name} onChange={(e) => setStudentForm({ ...studentForm, last_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Student Email (Login ID) *</label>
                <input type="email" required value={studentForm.email} onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Initial Portal Password *</label>
                <input required minLength={6} placeholder="e.g. Student@123" value={studentForm.password} onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Phone Number</label>
                <input value={studentForm.phone} onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Date of Birth</label>
                <input type="date" value={studentForm.date_of_birth} onChange={(e) => setStudentForm({ ...studentForm, date_of_birth: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Gender</label>
                <select value={studentForm.gender} onChange={(e) => setStudentForm({ ...studentForm, gender: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option>Male</option><option>Female</option><option>Other</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Previous School / Education</label>
                <input placeholder="e.g. 9.8 GPA SSC Board" value={studentForm.previous_education} onChange={(e) => setStudentForm({ ...studentForm, previous_education: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 mb-4">2. Academic Placement & Initial Fee Account</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Branch / Stream *</label>
                <select required value={studentForm.branch_id} onChange={(e) => setStudentForm({ ...studentForm, branch_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="">Select branch...</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Study Year *</label>
                <select required value={studentForm.year_id} onChange={(e) => setStudentForm({ ...studentForm, year_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="">Select year...</option>
                  {studyYears.map((sy) => <option key={sy.id} value={sy.id}>{sy.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Section</label>
                <select value={studentForm.section_id} onChange={(e) => setStudentForm({ ...studentForm, section_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="">Select section...</option>
                  {sections.filter((sec) => !studentForm.branch_id || String(sec.branch_id) === String(studentForm.branch_id)).map((sec) => (
                    <option key={sec.id} value={sec.id}>{sec.name} ({sec.branch_code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Annual Fee Assignment (INR)</label>
                <input type="number" min={0} value={studentForm.initial_fee_amount} onChange={(e) => setStudentForm({ ...studentForm, initial_fee_amount: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Admission Number (Auto if blank)</label>
                <input placeholder="ADM-2026-001" value={studentForm.admission_number} onChange={(e) => setStudentForm({ ...studentForm, admission_number: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Roll Number (Auto if blank)</label>
                <input placeholder="2026-MPC-001" value={studentForm.roll_number} onChange={(e) => setStudentForm({ ...studentForm, roll_number: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold text-slate-700 block mb-1">Residential Address</label>
                <input value={studentForm.address} onChange={(e) => setStudentForm({ ...studentForm, address: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 mb-4">3. Parent / Guardian Account Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Parent / Guardian Name</label>
                <input value={studentForm.parent_name} onChange={(e) => setStudentForm({ ...studentForm, parent_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Parent Phone</label>
                <input value={studentForm.parent_phone} onChange={(e) => setStudentForm({ ...studentForm, parent_phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Parent Portal Email</label>
                <input type="email" value={studentForm.parent_email} onChange={(e) => setStudentForm({ ...studentForm, parent_email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button disabled={submitting} type="submit" className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-2">
              <UserPlus className="w-4 h-4" />
              <span>{submitting ? 'Enrolling Student...' : 'Enroll Student & Provision Accounts'}</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ==================== VIEW 2: TRANSFERS & SECTIONS ====================
  if (mode === 'transfers') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Student Management • Part 7"
          title="Section Transfers & Institutional Mobility"
          subtitle="Move students between sections without duplicate allocation and process formal student transfer applications."
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        <form onSubmit={handleSectionTransfer} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-end gap-4 text-xs">
          <div className="flex-1">
            <label className="font-semibold text-slate-700 block mb-1">Select Student</label>
            <select required value={transferForm.student_id} onChange={(e) => setTransferForm({ ...transferForm, student_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Choose student...</option>
              {students.map((st) => (
                <option key={st.id} value={st.id}>{st.full_name || `${st.first_name} ${st.last_name}`} ({st.roll_number || st.admission_number})</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="font-semibold text-slate-700 block mb-1">Target Section</label>
            <select required value={transferForm.section_id} onChange={(e) => setTransferForm({ ...transferForm, section_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Choose section...</option>
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>{sec.branch_code || sec.branch_name} — {sec.name}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5">
            <ArrowRightLeft className="w-3.5 h-3.5" /> Execute Transfer
          </button>
        </form>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-xs text-slate-900">
            Student Transfer Applications ({transfers.length})
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Transfer Type / Reason</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transfers.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No pending formal transfer applications.</td></tr>
              ) : transfers.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{t.student_name || `Student #${t.student_id}`}</td>
                  <td className="px-4 py-3 text-slate-600">{t.reason || t.transfer_type || 'Section/Campus Transfer'}</td>
                  <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">{t.status || 'pending'}</span></td>
                  <td className="px-4 py-3 text-right space-x-1.5">
                    <button type="button" onClick={() => handleReviewTransfer(t.id, 'approve')} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">Approve</button>
                    <button type="button" onClick={() => handleReviewTransfer(t.id, 'reject')} className="px-2.5 py-1 rounded border border-rose-200 text-rose-700 font-semibold">Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== VIEW 3: ALL STUDENTS DIRECTORY + FULL DOSSIER ====================
  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Student Management • Part 7"
        title="Student Directory & Complete Profiles"
        subtitle="Search across all academic streams, inspect full tabbed student dossiers (attendance, marks, fees, documents, parent links), and manage enrollments."
        actions={
          <div className="flex items-center gap-2">
            <ExportCsvButton
              filename="college-students.csv"
              columns={[
                { key: 'full_name', label: 'Student Name' },
                { key: 'admission_number', label: 'Admission No' },
                { key: 'roll_number', label: 'Roll No' },
                { key: 'branch_name', label: 'Branch' },
                { key: 'section_name', label: 'Section' },
                { key: 'email', label: 'Email' },
                { key: 'status', label: 'Status' },
              ]}
              rows={filteredStudents}
            />
            <Link to="/dashboard/chairman/students/add" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
              <UserPlus className="w-4 h-4" /> Enroll Student
            </Link>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Search by student name, roll number, admission number, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200"
          />
        </div>
        <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="">All Branches</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
        </select>
        <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="">All Sections</option>
          {sections.map((s) => <option key={s.id} value={s.id}>{s.branch_code} — {s.name}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Admission / Roll No</th>
              <th className="px-4 py-3">Branch & Section</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Dossier</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Loading enrolled students...</td></tr>
            ) : filteredStudents.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No matching student records found.</td></tr>
            ) : filteredStudents.map((st) => (
              <tr key={st.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900">{st.full_name || `${st.first_name || ''} ${st.last_name || ''}`}</div>
                  <div className="text-[11px] text-slate-500">{st.email}</div>
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                  {st.roll_number || 'Pending'} <span className="text-slate-400">({st.admission_number || `#${st.id}`})</span>
                </td>
                <td className="px-4 py-3 text-slate-600">{st.branch_name || 'Unassigned'} {st.section_name ? `• ${st.section_name}` : ''}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {st.status || 'active'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => openDossier(st.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold"
                  >
                    <Eye className="w-3.5 h-3.5" /> Profile Dossier
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Individual Student Tabbed Profile Drawer/Modal */}
      {dossierOpen && (
        <div className="fixed inset-0 z-[1500] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {dossier?.student?.full_name || `${dossier?.student?.first_name || ''} ${dossier?.student?.last_name || ''}` || 'Student Profile'}
                </h2>
                <p className="text-xs text-slate-500">
                  {dossier?.student?.roll_number || 'Roll Pending'} • {dossier?.student?.branch_name || 'Branch'} • {dossier?.student?.section_name || 'Section'}
                </p>
              </div>
              <button type="button" onClick={() => setDossierOpen(false)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 pt-3 border-b border-slate-100 flex flex-wrap gap-2 text-xs font-semibold">
              {[
                { key: 'personal', label: 'Personal & Academic', icon: Users },
                { key: 'fees', label: 'Fees & Transactions', icon: Wallet },
                { key: 'attendance', label: 'Attendance', icon: CalendarCheck },
                { key: 'marks', label: 'Exam Marks', icon: Award },
                { key: 'documents', label: 'Documents', icon: FileText },
                { key: 'complaints', label: 'Complaints', icon: MessageSquare },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setDossierTab(t.key)}
                    className={`px-3 py-2 border-b-2 inline-flex items-center gap-1.5 ${
                      dossierTab === t.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-6 overflow-y-auto text-xs space-y-4">
              {dossierLoading ? (
                <div className="py-12 text-center text-slate-500">Loading complete institutional dossier...</div>
              ) : dossierTab === 'personal' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="font-bold text-slate-900">Student & Academic Record</div>
                    <div>Email: <strong>{dossier?.student?.email}</strong></div>
                    <div>Phone: <strong>{dossier?.student?.phone || 'N/A'}</strong></div>
                    <div>Admission No: <strong>{dossier?.student?.admission_number}</strong></div>
                    <div>Academic Year: <strong>{dossier?.student?.academic_year_name || 'Current'}</strong></div>
                    <div>Address: <strong>{dossier?.student?.address || 'N/A'}</strong></div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="font-bold text-slate-900">Parent / Guardian Record</div>
                    <div>Guardian Name: <strong>{dossier?.student?.parent_name || 'Not linked'}</strong></div>
                    <div>Guardian Phone: <strong>{dossier?.student?.parent_phone || 'N/A'}</strong></div>
                    <div>Guardian Email: <strong>{dossier?.student?.parent_email || 'N/A'}</strong></div>
                    <div>Status: <strong className="uppercase">{dossier?.student?.status || 'active'}</strong></div>
                  </div>
                </div>
              ) : dossierTab === 'fees' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><div className="text-slate-500">Assigned Payable</div><div className="text-base font-bold">{formatINR(dossier?.feeAccount?.net_payable || 0)}</div></div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><div className="text-emerald-700">Paid</div><div className="text-base font-bold text-emerald-800">{formatINR(dossier?.feeAccount?.total_paid || 0)}</div></div>
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200"><div className="text-rose-700">Remaining Due</div><div className="text-base font-bold text-rose-800">{formatINR(dossier?.feeAccount?.due_amount || 0)}</div></div>
                  </div>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <tr><th className="p-2.5">Receipt / Ref</th><th className="p-2.5">Method</th><th className="p-2.5">Status</th><th className="p-2.5 text-right">Amount</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(dossier?.transactions || []).map((tx) => (
                          <tr key={tx.id}><td className="p-2.5 font-mono">{tx.receipt_number || tx.transaction_reference}</td><td className="p-2.5">{tx.payment_method}</td><td className="p-2.5 uppercase">{tx.status}</td><td className="p-2.5 text-right font-bold">{formatINR(tx.amount)}</td></tr>
                        ))}
                        {(dossier?.transactions || []).length === 0 && <tr><td colSpan={4} className="p-4 text-center text-slate-500">No fee transactions yet.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : dossierTab === 'attendance' ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  Marked Records: <strong>{dossier?.attendance?.total_classes ?? 0}</strong> • Present: <strong className="text-emerald-700">{dossier?.attendance?.present_classes ?? 0}</strong> • Absent: <strong className="text-rose-700">{dossier?.attendance?.absent_classes ?? 0}</strong>
                </div>
              ) : dossierTab === 'marks' ? (
                <div className="space-y-2">
                  {(dossier?.marks || []).map((m, idx) => (
                    <div key={idx} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div><strong>{m.subject_name || `Subject #${m.subject_id}`}</strong> — {m.exam_name || 'Examination'}</div>
                      <span className="font-bold text-blue-700">{m.marks_obtained} / {m.max_marks || 100}</span>
                    </div>
                  ))}
                  {(dossier?.marks || []).length === 0 && <div className="p-4 text-center text-slate-500">No examination marks entered yet.</div>}
                </div>
              ) : dossierTab === 'documents' ? (
                <div className="space-y-2">
                  {(dossier?.documents || []).map((d, idx) => (
                    <div key={idx} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                      <span>{d.document_type || d.title || 'Document'}</span>
                      <span className="text-slate-500 uppercase">{d.verification_status || 'uploaded'}</span>
                    </div>
                  ))}
                  {(dossier?.documents || []).length === 0 && <div className="p-4 text-center text-slate-500">No uploaded student documents yet.</div>}
                </div>
              ) : (
                <div className="space-y-2">
                  {(dossier?.complaints || []).map((c, idx) => (
                    <div key={idx} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div><strong>{c.subject}</strong> — {formatDate(c.created_at)}</div>
                      <span className="uppercase font-semibold">{c.status}</span>
                    </div>
                  ))}
                  {(dossier?.complaints || []).length === 0 && <div className="p-4 text-center text-slate-500">No complaints submitted by this student.</div>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChairmanStudentCentre;
