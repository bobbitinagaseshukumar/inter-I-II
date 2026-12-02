import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Plus, Trash2, ArrowRight, ArrowLeft, Save } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

const STEPS = [
  '1. Personal Info',
  '2. Professional Info',
  '3. Qualifications',
  '4. Dept & Branches',
  '5. Documents',
  '6. Login Account',
  '7. Review & Save',
];

export const FacultyRegistrationWizardPage = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [refs, setRefs] = useState({ academicYears: [], departments: [], branches: [], settings: {} });
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    dateOfBirth: '',
    gender: 'Male',
    bloodGroup: '',
    contactPhone: '',
    personalEmail: '',
    officialEmail: '',
    presentAddress: '',
    permanentAddress: '',
    emergencyContact: '',
    employeeCode: '',
    designation: 'Lecturer',
    departmentId: '',
    employmentType: 'Permanent',
    employmentStatus: 'Active',
    joiningDate: new Date().toISOString().slice(0, 10),
    yearsOfExperience: 0,
    previousInstitution: '',
    specialization: '',
    bio: '',
    maxWeeklyPeriods: 24,
    maxDailyPeriods: 6,
    academicYearId: '',
    qualifications: [{ degree: 'M.Sc.', specialization: '', institution: '', university: '', completionYear: 2020, percentageOrCgpa: '' }],
    branchAssignments: [],
    documents: [],
    accountMode: 'create',
    sendInviteEmail: true,
    salaryProfile: { payGrade: 'Lecturer Grade I', basicPay: 45000, allowances: 5000, deductions: 2000 },
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await apiClient.get('/faculty/reference-options');
        const data = res?.data || {};
        setRefs(data);
        const curAy = (data.academicYears || []).find((y) => y.is_current) || data.academicYears?.[0];
        setForm((prev) => ({
          ...prev,
          academicYearId: curAy?.id || '',
          departmentId: data.departments?.[0]?.id || '',
        }));
      } catch (err) {
        setNotice({ type: 'error', message: err?.message || 'Unable to load reference options' });
      }
    })();
  }, []);

  const toggleBranch = (branchId) => {
    const exists = form.branchAssignments.some((b) => Number(b.branchId) === Number(branchId));
    setForm({
      ...form,
      branchAssignments: exists
        ? form.branchAssignments.filter((b) => Number(b.branchId) !== Number(branchId))
        : [...form.branchAssignments, { branchId: Number(branchId), roleTitle: form.designation }],
    });
  };

  const attachDoc = (file, docType = 'resume') => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        documents: [
          ...prev.documents,
          {
            documentType: docType,
            documentTitle: file.name,
            originalFilename: file.name,
            mimeType: file.type || 'application/pdf',
            fileSizeBytes: file.size,
            dataBase64: String(reader.result || '').split(',')[1] || '',
          },
        ],
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await apiClient.post(
        '/faculty',
        {
          ...form,
          departmentId: form.departmentId ? Number(form.departmentId) : null,
          academicYearId: form.academicYearId ? Number(form.academicYearId) : null,
          yearsOfExperience: Number(form.yearsOfExperience || 0),
          qualifications: form.qualifications.filter((q) => q.degree && q.institution),
        },
        { headers: { 'Idempotency-Key': `facreg-${Date.now()}` } }
      );
      setNotice({ type: 'success', message: `Faculty "${res?.data?.employee_code}" registered cleanly!` });
      setTimeout(() => navigate(`/dashboard/chairman/faculty/${res?.data?.id}`), 800);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Faculty registration failed' });
    } finally {
      setSubmitting(false);
    }
  };

  const empTypes = refs.settings?.employment_types || ['Permanent', 'Contract', 'Visiting Faculty', 'Part-Time', 'Temporary'];

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Faculty Management • 7-Step Onboarding Wizard"
        title="Register New Faculty / Lecturer"
        subtitle="Create a canonical faculty profile with qualifications, department & branch assignments, private documents, salary structure, and portal login."
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-2 min-w-max">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                step === idx ? 'bg-blue-600 text-white' : idx < step ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-600'
              }`}
            >
              {idx < step && <Check className="w-3.5 h-3.5" />}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs text-xs space-y-5">
        {step === 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div><label className="font-semibold block mb-1">First Name *</label><input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Last Name</label><input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Mobile Number *</label><input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Official Email</label><input type="email" value={form.officialEmail} onChange={(e) => setForm({ ...form, officialEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Personal Email</label><input type="email" value={form.personalEmail} onChange={(e) => setForm({ ...form, personalEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Date of Birth</label><input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Gender</label><select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"><option>Male</option><option>Female</option><option>Other</option></select></div>
            <div><label className="font-semibold block mb-1">Emergency Contact</label><input value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Present Address</label><input value={form.presentAddress} onChange={(e) => setForm({ ...form, presentAddress: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div><label className="font-semibold block mb-1">Faculty / Employee ID *</label><input value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} placeholder="FAC-2026-01" className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono" /></div>
            <div><label className="font-semibold block mb-1">Designation *</label><input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Employment Type</label><select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">{empTypes.map((t) => <option key={t} value={t}>{t}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Joining Date</label><input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Experience (Years)</label><input type="number" step="0.5" value={form.yearsOfExperience} onChange={(e) => setForm({ ...form, yearsOfExperience: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Specialization</label><input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Max Weekly Periods</label><input type="number" min={1} max={60} value={form.maxWeeklyPeriods} onChange={(e) => setForm({ ...form, maxWeeklyPeriods: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Base Monthly Pay (₹)</label><input type="number" min={0} value={form.salaryProfile.basicPay} onChange={(e) => setForm({ ...form, salaryProfile: { ...form.salaryProfile, basicPay: Number(e.target.value) } })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-900">Educational Qualifications</h3>
              <button
                type="button"
                onClick={() => setForm({ ...form, qualifications: [...form.qualifications, { degree: 'B.Ed.', specialization: '', institution: '', university: '', completionYear: 2021, percentageOrCgpa: '' }] })}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Qualification
              </button>
            </div>
            {form.qualifications.map((q, idx) => (
              <div key={idx} className="p-3 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input placeholder="Degree *" value={q.degree} onChange={(e) => { const n = [...form.qualifications]; n[idx].degree = e.target.value; setForm({ ...form, qualifications: n }); }} className="px-2.5 py-1.5 rounded border border-slate-200" />
                <input placeholder="Institution *" value={q.institution} onChange={(e) => { const n = [...form.qualifications]; n[idx].institution = e.target.value; setForm({ ...form, qualifications: n }); }} className="px-2.5 py-1.5 rounded border border-slate-200" />
                <input placeholder="University" value={q.university} onChange={(e) => { const n = [...form.qualifications]; n[idx].university = e.target.value; setForm({ ...form, qualifications: n }); }} className="px-2.5 py-1.5 rounded border border-slate-200" />
                <input placeholder="CGPA / %" value={q.percentageOrCgpa} onChange={(e) => { const n = [...form.qualifications]; n[idx].percentageOrCgpa = e.target.value; setForm({ ...form, qualifications: n }); }} className="px-2.5 py-1.5 rounded border border-slate-200" />
                <button type="button" onClick={() => setForm({ ...form, qualifications: form.qualifications.filter((_, i) => i !== idx) })} className="text-rose-600 justify-self-end"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold block mb-1">Primary Department</label>
                <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="">Select Department</option>
                  {(refs.departments || []).map((d) => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Academic Year Scope</label>
                <select value={form.academicYearId} onChange={(e) => setForm({ ...form, academicYearId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  {(refs.academicYears || []).map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <p className="font-semibold text-slate-700 mb-2">Assign Academic Branches (Reusing Branch Management)</p>
              <div className="flex flex-wrap gap-3">
                {(refs.branches || []).map((b) => {
                  const checked = form.branchAssignments.some((x) => Number(x.branchId) === Number(b.id));
                  return (
                    <label key={b.id} className={`px-4 py-2 rounded-xl border cursor-pointer font-semibold ${checked ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200'}`}>
                      <input type="checkbox" className="mr-2" checked={checked} onChange={() => toggleBranch(b.id)} />
                      {b.code} — {b.name}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Upload Private HR Documents (Resume, Degree Certificates, Appointment Letter)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {['resume', 'degree_certificate', 'experience_letter', 'appointment_letter'].map((docType) => (
                <div key={docType} className="p-3 rounded-xl border border-slate-200 space-y-1.5">
                  <p className="font-bold uppercase text-slate-700">{docType.replace('_', ' ')}</p>
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => attachDoc(e.target.files?.[0], docType)} className="w-full" />
                </div>
              ))}
            </div>
            <p className="text-slate-500">Attached documents ready: <strong>{form.documents.length}</strong></p>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Portal Login Provisioning (Faculty Role)</h3>
            <div className="flex flex-wrap gap-4">
              {[
                { v: 'create', l: 'Create Secure Faculty Login & Send Invite' },
                { v: 'skip', l: 'Save HR Profile Only (Create Login Later)' },
              ].map((opt) => (
                <label key={opt.v} className={`p-3 rounded-xl border cursor-pointer font-semibold ${form.accountMode === opt.v ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}>
                  <input type="radio" className="mr-2" checked={form.accountMode === opt.v} onChange={() => setForm({ ...form, accountMode: opt.v })} />
                  {opt.l}
                </label>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Review Canonical Faculty Record Before Saving</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div><span className="text-slate-400 block">Name</span><strong>{form.firstName} {form.lastName}</strong></div>
              <div><span className="text-slate-400 block">Employee ID</span><strong>{form.employeeCode}</strong></div>
              <div><span className="text-slate-400 block">Designation</span><strong>{form.designation} ({form.employmentType})</strong></div>
              <div><span className="text-slate-400 block">Branches Assigned</span><strong>{form.branchAssignments.length}</strong></div>
              <div><span className="text-slate-400 block">Qualifications / Docs</span><strong>{form.qualifications.length} quals · {form.documents.length} docs</strong></div>
              <div><span className="text-slate-400 block">Login Mode</span><strong>{form.accountMode}</strong></div>
            </div>
            <div className="flex justify-end">
              <button type="button" disabled={submitting} onClick={handleSubmit} className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5">
                <Save className="w-4 h-4" /> {submitting ? 'Saving Faculty Record...' : 'Create Canonical Faculty Profile'}
              </button>
            </div>
          </div>
        )}

        <div className="flex justify-between pt-4 border-t border-slate-100">
          <button type="button" disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="px-4 py-2 rounded-lg border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
          {step < STEPS.length - 1 && (
            <button type="button" onClick={() => setStep((s) => s + 1)} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1">
              Next Step <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FacultyRegistrationWizardPage;
