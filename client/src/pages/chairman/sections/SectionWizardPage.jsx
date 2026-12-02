import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

const STEPS = ['Section Info', 'Capacity', 'Faculty', 'Classroom', 'Subjects', 'Review & Create'];

export default function SectionWizardPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const [refs, setRefs] = useState({
    academicYears: [],
    branches: [],
    studyYears: [],
    faculty: [],
    classrooms: [],
    subjects: [],
    customFields: [],
  });

  const [form, setForm] = useState({
    branchId: '',
    academicYearId: '',
    studyLevel: 1,
    sectionName: '',
    sectionCode: '',
    displayName: '',
    description: '',
    status: 'ACTIVE',
    maximumCapacity: 60,
    minimumEnrollmentTarget: 15,
    admissionSeatCapacity: 60,
    reservedSeatCapacity: 0,
    capacityWarningThreshold: 90,
    classTeacherId: '',
    assistantTeacherId: '',
    coordinatorId: '',
    classroomId: '',
    allowClassroomOverride: false,
    subjects: [],
    customValues: {},
  });

  useEffect(() => {
    apiClient
      .get('/sections/reference-options')
      .then((res) => {
        const d = res.data?.data || {};
        setRefs({
          academicYears: d.academicYears || [],
          branches: d.branches || [],
          studyYears: d.studyYears || [],
          faculty: d.faculty || [],
          classrooms: d.classrooms || [],
          subjects: d.subjects || [],
          customFields: d.customFields || [],
        });
        const curY = d.academicYears?.find((y) => y.is_current) || d.academicYears?.[0];
        const firstBr = d.branches?.[0];
        setForm((p) => ({
          ...p,
          academicYearId: curY ? String(curY.id) : '',
          branchId: firstBr ? String(firstBr.id) : '',
          maximumCapacity: d.settings?.default_max_capacity || 60,
          admissionSeatCapacity: d.settings?.default_max_capacity || 60,
        }));
      })
      .catch(() => setNotice({ type: 'error', message: 'Could not load wizard catalogs' }));
  }, []);

  // Auto-suggest section code cleanly whenever branch/year/name change
  const updateSuggestedCode = (nextFields) => {
    const merged = { ...form, ...nextFields };
    const br = refs.branches.find((b) => String(b.id) === String(merged.branchId));
    const yr = refs.academicYears.find((y) => String(y.id) === String(merged.academicYearId));
    const yrShort = (yr?.name || '2026').slice(0, 4);
    const cleanSec = String(merged.sectionName || '').replace(/section\s*/i, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'A';
    if (!nextFields.sectionCode && merged.sectionName) {
      merged.sectionCode = `${br?.code || 'SEC'}-${yrShort}-${cleanSec}`;
    }
    setForm(merged);
  };

  const toggleSubject = (subjectId) => {
    const exists = form.subjects.some((s) => s.subjectId === subjectId);
    setForm({
      ...form,
      subjects: exists
        ? form.subjects.filter((s) => s.subjectId !== subjectId)
        : [...form.subjects, { subjectId, facultyId: '', isCompulsory: true, displayOrder: form.subjects.length }],
    });
  };

  const handleSubmit = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiClient.post('/sections', {
        ...form,
        branchId: Number(form.branchId),
        academicYearId: Number(form.academicYearId),
        classroomId: form.classroomId ? Number(form.classroomId) : null,
        classTeacherId: form.classTeacherId || null,
        assistantTeacherId: form.assistantTeacherId || null,
        coordinatorId: form.coordinatorId || null,
      });
      navigate(`/dashboard/chairman/sections/${res.data?.data?.id}`);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Section creation failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Section Creation Wizard"
        title="Create New Section"
        subtitle="Guided 6-step section setup with duplicate code checks, classroom conflict verification, faculty roles, and curriculum subjects."
        actions={<Link to="/dashboard/chairman/sections/all" className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Back to Sections</Link>}
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <div className="bg-white rounded-2xl border border-slate-200 p-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[580px] gap-2">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => idx <= step && setStep(idx)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold ${
                idx === step ? 'bg-blue-600 text-white' : idx < step ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500'
              }`}
            >
              <span>{idx < step ? <Check className="w-3.5 h-3.5" /> : idx + 1}</span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
        {step === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Branch *</label>
              <select value={form.branchId} onChange={(e) => updateSuggestedCode({ branchId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
                {refs.branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year *</label>
              <select value={form.academicYearId} onChange={(e) => updateSuggestedCode({ academicYearId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
                {refs.academicYears.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Section Name *</label>
              <input value={form.sectionName} onChange={(e) => updateSuggestedCode({ sectionName: e.target.value })} placeholder="e.g. Section A" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Section Code (Auto-Suggested, Editable) *</label>
              <input value={form.sectionCode} onChange={(e) => setForm({ ...form, sectionCode: e.target.value.toUpperCase() })} placeholder="e.g. MPC-2026-A" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono font-bold uppercase" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Study Level</label>
              <select value={form.studyLevel} onChange={(e) => setForm({ ...form, studyLevel: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
                {(refs.studyYears.length ? refs.studyYears : [{ id: 1, name: '1st Year' }, { id: 2, name: '2nd Year' }]).map((sy) => (
                  <option key={sy.id} value={sy.id}>{sy.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
                <option value="ACTIVE">ACTIVE</option>
                <option value="DRAFT">DRAFT</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Maximum Student Capacity</label>
              <input type="number" value={form.maximumCapacity} onChange={(e) => setForm({ ...form, maximumCapacity: Number(e.target.value), admissionSeatCapacity: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Seat Allocation</label>
              <input type="number" value={form.admissionSeatCapacity} onChange={(e) => setForm({ ...form, admissionSeatCapacity: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reserved Seats</label>
              <input type="number" value={form.reservedSeatCapacity} onChange={(e) => setForm({ ...form, reservedSeatCapacity: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Capacity Warning Threshold (%)</label>
              <input type="number" min={1} max={100} value={form.capacityWarningThreshold} onChange={(e) => setForm({ ...form, capacityWarningThreshold: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Class Teacher</label>
              <select value={form.classTeacherId} onChange={(e) => setForm({ ...form, classTeacherId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
                <option value="">-- Select Later --</option>
                {refs.faculty.filter((f) => f.is_active !== false).map((f) => (
                  <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code || 'Fac'})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assistant Class Teacher</label>
              <select value={form.assistantTeacherId} onChange={(e) => setForm({ ...form, assistantTeacherId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
                <option value="">-- Optional --</option>
                {refs.faculty.filter((f) => f.is_active !== false).map((f) => (
                  <option key={f.id} value={f.id}>{f.full_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Section Coordinator</label>
              <select value={form.coordinatorId} onChange={(e) => setForm({ ...form, coordinatorId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
                <option value="">-- Optional --</option>
                {refs.faculty.filter((f) => f.is_active !== false).map((f) => (
                  <option key={f.id} value={f.id}>{f.full_name}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {refs.classrooms.map((c) => {
                const selected = String(form.classroomId) === String(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setForm({ ...form, classroomId: selected ? '' : String(c.id) })}
                    className={`p-4 rounded-2xl border text-left transition ${selected ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}
                  >
                    <div className="font-bold text-slate-900 text-xs">{c.room_number}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{c.building} • {c.floor}</div>
                    <div className="text-[11px] font-semibold text-blue-700 mt-1">Capacity: {c.capacity} seats</div>
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={form.allowClassroomOverride} onChange={(e) => setForm({ ...form, allowClassroomOverride: e.target.checked })} />
              Authorize shift-sharing override if classroom is already assigned
            </label>
          </div>
        )}

        {step === 4 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-72 overflow-y-auto p-1">
            {refs.subjects.map((sub) => {
              const checked = form.subjects.some((s) => s.subjectId === sub.id);
              return (
                <label key={sub.id} className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer ${checked ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}>
                  <input type="checkbox" checked={checked} onChange={() => toggleSubject(sub.id)} />
                  <span className="font-semibold">{sub.name}</span>
                  <span className="text-[10px] text-slate-400 ml-auto">{sub.code}</span>
                </label>
              );
            })}
          </div>
        )}

        {step === 5 && (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div><span className="text-slate-400 font-bold uppercase text-[10px]">Section</span><div className="font-bold text-slate-900 text-sm mt-1">{form.sectionCode} — {form.sectionName}</div></div>
            <div><span className="text-slate-400 font-bold uppercase text-[10px]">Capacity</span><div className="font-bold text-slate-900 text-sm mt-1">{form.maximumCapacity} Max ({form.capacityWarningThreshold}% Warn)</div></div>
            <div><span className="text-slate-400 font-bold uppercase text-[10px]">Curriculum</span><div className="font-bold text-slate-900 text-sm mt-1">{form.subjects.length} Selected Subjects</div></div>
          </div>
        )}

        <div className="flex justify-between pt-4 border-t border-slate-100">
          <button type="button" disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold disabled:opacity-40">
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" disabled={step === 0 && (!form.sectionName.trim() || !form.sectionCode.trim())} onClick={() => setStep((s) => s + 1)} className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold disabled:opacity-40">
              Next Step <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={handleSubmit} className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
              <Sparkles className="w-4 h-4" /> {busy ? 'Creating...' : 'Create Section'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
