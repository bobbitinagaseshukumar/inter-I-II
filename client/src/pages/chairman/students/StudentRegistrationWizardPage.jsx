import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Sparkles, Search } from 'lucide-react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

const STEPS = ['Personal Info', 'Parent / Guardian', 'Academic Placement', 'Documents', 'Login Account', 'Review & Register'];

export default function StudentRegistrationWizardPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], studyYears: [], customFields: [] });
  const [parentResults, setParentResults] = useState([]);
  const [parentSearch, setParentSearch] = useState('');

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    dateOfBirth: '2009-06-15',
    gender: 'Male',
    bloodGroup: 'O+',
    nationality: 'Indian',
    motherTongue: 'Telugu',
    personalEmail: '',
    primaryPhone: '',
    emergencyContact: '',
    presentAddress: '',
    permanentAddress: '',
    aadhaarNumber: '',

    existingParentId: '',
    fatherName: '',
    fatherPhone: '',
    fatherEmail: '',
    motherName: '',
    motherPhone: '',
    motherEmail: '',
    guardianName: '',
    guardianRelation: 'Father',
    guardianPhone: '',
    guardianEmail: '',

    admissionNumber: `ADM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`,
    academicYearId: '',
    yearId: 1,
    branchId: '',
    sectionId: '',
    rollNumber: '',
    previousSchool: '',
    previousQualification: 'SSC / 10th',

    documents: [],
    accountMode: 'none',
    accountEmail: '',
    accountUsername: '',
    sendActivationEmail: true,
    customValues: {},
  });

  useEffect(() => {
    Promise.all([
      apiClient.get('/sections/reference-options'),
      apiClient.get('/sections', { params: { limit: 150 } }),
      apiClient.get('/students/custom-fields'),
    ]).then(([rRes, sRes, cfRes]) => {
      const rd = rRes.data?.data || {};
      const curY = rd.academicYears?.find((y) => y.is_current) || rd.academicYears?.[0];
      const br = rd.branches?.[0];
      setRefs({
        academicYears: rd.academicYears || [],
        branches: rd.branches || [],
        sections: sRes.data?.data?.sections || [],
        studyYears: rd.studyYears || [],
        customFields: cfRes.data?.data || [],
      });
      setForm((p) => ({
        ...p,
        academicYearId: curY ? String(curY.id) : '',
        branchId: br ? String(br.id) : '',
      }));
    }).catch(() => {});
  }, []);

  const searchExistingParents = async () => {
    const res = await apiClient.get('/students/guardians', { params: { search: parentSearch } });
    setParentResults(res.data?.data || []);
  };

  const addLocalDocumentRow = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setForm((p) => ({
      ...p,
      documents: [
        ...p.documents,
        {
          documentCategory: 'previous_education',
          documentTitle: file.name.replace(/\.[^.]+$/, ''),
          fileName: file.name,
          mimeType: file.type || 'application/pdf',
          fileSizeBytes: file.size || 1024,
          isRestricted: true,
        },
      ],
    }));
  };

  const handleSubmit = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiClient.post('/students', {
        ...form,
        academicYearId: Number(form.academicYearId),
        branchId: Number(form.branchId),
        yearId: Number(form.yearId || 1),
        sectionId: form.sectionId ? Number(form.sectionId) : null,
        existingParentId: form.existingParentId || null,
        rollNumber: form.rollNumber || null,
      });
      const created = res.data?.data?.student;
      navigate(`/dashboard/chairman/students/${created.id}`);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Registration failed. Review your inputs.' });
    } finally {
      setBusy(false);
    }
  };

  const eligibleSections = refs.sections.filter(
    (s) =>
      String(s.branch_id) === String(form.branchId) &&
      (!form.academicYearId || String(s.academic_year_id) === String(form.academicYearId)) &&
      s.status === 'ACTIVE'
  );

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="6-Step Student Registration"
        title="Register New Canonical Student"
        subtitle="Creates unified student identity, academic enrollment, sibling-deduplicated parent links, private documents, and optional portal account in one safe workflow."
        actions={<Link to="/dashboard/chairman/students" className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Back to Directory</Link>}
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <div className="bg-white rounded-2xl border border-slate-200 p-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[600px] gap-2">
          {STEPS.map((label, idx) => (
            <button key={label} type="button" onClick={() => idx <= step && setStep(idx)} className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold ${idx === step ? 'bg-blue-600 text-white' : idx < step ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500'}`}>
              <span>{idx < step ? <Check className="w-3.5 h-3.5" /> : idx + 1}</span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
        {step === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input placeholder="First Name *" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold" />
            <input placeholder="Last Name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div><label className="block text-[11px] font-semibold text-slate-500 mb-1">Date of Birth *</label><input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" /></div>
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs"><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select>
            <input placeholder="Primary Mobile Number *" value={form.primaryPhone} onChange={(e) => setForm({ ...form, primaryPhone: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold" />
            <input placeholder="Personal Email" value={form.personalEmail} onChange={(e) => setForm({ ...form, personalEmail: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input placeholder="Present Address" value={form.presentAddress} onChange={(e) => setForm({ ...form, presentAddress: e.target.value })} className="md:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3">
              <div className="text-xs font-bold text-slate-700">Link Existing Parent (Sibling Deduplication)</div>
              <div className="flex gap-2">
                <input value={parentSearch} onChange={(e) => setParentSearch(e.target.value)} placeholder="Search parent by phone, name, or email..." className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
                <button type="button" onClick={searchExistingParents} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"><Search className="w-3.5 h-3.5 inline mr-1" /> Search</button>
              </div>
              {parentResults.length > 0 && (
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {parentResults.map((pr) => (
                    <label key={pr.id} className="flex items-center gap-2 p-2 rounded-lg bg-white border border-slate-200 text-xs cursor-pointer">
                      <input type="radio" name="existingParent" checked={form.existingParentId === pr.id} onChange={() => setForm({ ...form, existingParentId: pr.id })} />
                      <span><strong>{pr.father_name || pr.guardian_name}</strong> • {pr.father_phone || pr.guardian_phone} ({pr.linked_children_count} children)</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            {!form.existingParentId && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input placeholder="Father Name" value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <input placeholder="Father Mobile" value={form.fatherPhone} onChange={(e) => setForm({ ...form, fatherPhone: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <input placeholder="Father Email" value={form.fatherEmail} onChange={(e) => setForm({ ...form, fatherEmail: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <input placeholder="Mother Name" value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <input placeholder="Mother Mobile" value={form.motherPhone} onChange={(e) => setForm({ ...form, motherPhone: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <input placeholder="Guardian Relation" value={form.guardianRelation} onChange={(e) => setForm({ ...form, guardianRelation: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="block text-xs font-semibold mb-1">Admission Number *</label><input value={form.admissionNumber} onChange={(e) => setForm({ ...form, admissionNumber: e.target.value.toUpperCase() })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono font-bold" /></div>
            <div><label className="block text-xs font-semibold mb-1">Academic Year *</label><select value={form.academicYearId} onChange={(e) => setForm({ ...form, academicYearId: e.target.value, sectionId: '' })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">{refs.academicYears.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></div>
            <div><label className="block text-xs font-semibold mb-1">Branch *</label><select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value, sectionId: '' })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">{refs.branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}</select></div>
            <div><label className="block text-xs font-semibold mb-1">Section (Active Seats Only)</label><select value={form.sectionId} onChange={(e) => setForm({ ...form, sectionId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"><option value="">-- Allocate Later --</option>{eligibleSections.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name} ({s.student_count}/{s.maximum_capacity})</option>)}</select></div>
            <input placeholder="Roll Number (Leave blank for auto-sequence)" value={form.rollNumber} onChange={(e) => setForm({ ...form, rollNumber: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono" />
            <input placeholder="Previous School" value={form.previousSchool} onChange={(e) => setForm({ ...form, previousSchool: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <label className="inline-block px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold cursor-pointer hover:bg-slate-100">
              Attach Student Document (PDF/JPG/PNG)
              <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={addLocalDocumentRow} className="hidden" />
            </label>
            <div className="divide-y divide-slate-100 text-xs">{form.documents.map((d, i) => <div key={i} className="py-2 flex justify-between"><span>{d.fileName} ({d.documentCategory})</span><span className="text-emerald-700 font-semibold">Queued</span></div>)}</div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4 max-w-lg text-xs">
            <select value={form.accountMode} onChange={(e) => setForm({ ...form, accountMode: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold">
              <option value="none">Register without Login Account (Create later)</option>
              <option value="create">Create Student Portal Account & Send Activation Token</option>
            </select>
            {form.accountMode === 'create' && (
              <>
                <input placeholder="Student Portal Email (defaults to personal email)" value={form.accountEmail} onChange={(e) => setForm({ ...form, accountEmail: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
                <input placeholder="Preferred Username" value={form.accountUsername} onChange={(e) => setForm({ ...form, accountUsername: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono" />
              </>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div><span className="text-slate-400 uppercase font-bold text-[10px]">Student</span><div className="font-bold text-slate-900 text-sm mt-1">{form.firstName} {form.lastName}</div><div className="text-slate-500">{form.primaryPhone}</div></div>
            <div><span className="text-slate-400 uppercase font-bold text-[10px]">Admission & Stream</span><div className="font-bold text-slate-900 text-sm mt-1 font-mono">{form.admissionNumber}</div></div>
            <div><span className="text-slate-400 uppercase font-bold text-[10px]">Portal Login</span><div className="font-bold text-slate-900 text-sm mt-1">{form.accountMode === 'create' ? 'Will Create & Email Invite' : 'Deferred'}</div></div>
          </div>
        )}

        <div className="flex justify-between pt-4 border-t border-slate-100">
          <button type="button" disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold disabled:opacity-40"><ChevronLeft className="w-4 h-4" /> Previous</button>
          {step < STEPS.length - 1 ? (
            <button type="button" disabled={step === 0 && (!form.firstName.trim() || !form.primaryPhone.trim())} onClick={() => setStep((s) => s + 1)} className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold disabled:opacity-40">Next Step <ChevronRight className="w-4 h-4" /></button>
          ) : (
            <button type="button" disabled={busy} onClick={handleSubmit} className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"><Sparkles className="w-4 h-4" /> {busy ? 'Registering...' : 'Register Student'}</button>
          )}
        </div>
      </div>
    </div>
  );
}
