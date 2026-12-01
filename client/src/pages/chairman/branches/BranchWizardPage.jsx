import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Plus, Trash2, Sparkles } from 'lucide-react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

const STEPS = [
  'Basic Details',
  'Year & Capacity',
  'Coordinator',
  'Subjects',
  'Sections',
  'Review & Launch',
];

export default function BranchWizardPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [refs, setRefs] = useState({
    academicYears: [],
    faculty: [],
    subjects: [],
    departments: [],
    courses: [],
    classrooms: [],
    studyYears: [],
  });
  const [customFields, setCustomFields] = useState([]);

  const [form, setForm] = useState({
    code: '',
    name: '',
    displayName: '',
    branchCategory: 'Intermediate / Pre-University',
    departmentId: '',
    courseId: '',
    durationYears: 2,
    eligibilityCriteria: '10th Class / SSC Pass from recognized board',
    description: '',
    showOnWebsite: true,
    status: 'ACTIVE',

    academicYearId: '',
    isAvailableInYear: true,
    isAdmissionOpen: true,
    seatCapacity: 120,
    admissionCapacity: 120,
    reservedCapacity: 0,
    minTargetEnrollment: 30,
    minAttendancePercentage: 75,
    examPattern: 'Board Annual + Internal Assessments',
    academicInstructions: '',
    admissionOpenDate: '',
    admissionCloseDate: '',

    coordinatorFacultyId: '',
    coordinatorRoleTitle: 'Head of Department / Coordinator',

    subjectIds: [],
    newSubjects: [],

    sections: [
      { name: 'Section A', code: '', yearId: 1, capacity: 60, classroomId: '', classTeacherId: '' },
    ],

    customValues: {},
  });

  useEffect(() => {
    Promise.all([
      apiClient.get('/branches/reference-options'),
      apiClient.get('/branches/custom-fields'),
    ])
      .then(([rRes, cfRes]) => {
        const data = rRes.data?.data || {};
        setRefs({
          academicYears: data.academicYears || [],
          faculty: data.faculty || [],
          subjects: data.subjects || [],
          departments: data.departments || [],
          courses: data.courses || [],
          classrooms: data.classrooms || [],
          studyYears: data.studyYears || [],
        });
        setCustomFields(cfRes.data?.data || []);
        const curYr = (data.academicYears || []).find((y) => y.is_current) || data.academicYears?.[0];
        if (curYr) {
          setForm((prev) => ({ ...prev, academicYearId: String(curYr.id) }));
        }
      })
      .catch(() => setNotice({ type: 'error', message: 'Failed to load wizard reference lists' }));
  }, []);

  const toggleSubjectId = (sid) => {
    setForm((prev) => ({
      ...prev,
      subjectIds: prev.subjectIds.includes(sid)
        ? prev.subjectIds.filter((id) => id !== sid)
        : [...prev.subjectIds, sid],
    }));
  };

  const addNewSubjectRow = () => {
    setForm((prev) => ({
      ...prev,
      newSubjects: [
        ...prev.newSubjects,
        { code: '', name: '', yearId: 1, isPractical: false, totalMarks: 100, passingMarks: 35, credits: 4, weeklyHours: 5 },
      ],
    }));
  };

  const addSectionRow = () => {
    setForm((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          name: `Section ${String.fromCharCode(65 + prev.sections.length)}`,
          code: '',
          yearId: 1,
          capacity: 60,
          classroomId: '',
          classTeacherId: '',
        },
      ],
    }));
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setNotice(null);
    try {
      const cleanSections = form.sections.filter((s) => s.name?.trim());
      const cleanNewSubjects = form.newSubjects.filter((s) => s.code?.trim() && s.name?.trim());
      const res = await apiClient.post('/branches', {
        ...form,
        departmentId: form.departmentId || null,
        courseId: form.courseId || null,
        academicYearId: form.academicYearId || null,
        coordinatorFacultyId: form.coordinatorFacultyId || null,
        sections: cleanSections,
        newSubjects: cleanNewSubjects,
      });
      const created = res.data?.data;
      navigate(`/dashboard/chairman/branches/${created.id}`);
    } catch (err) {
      setNotice({
        type: 'error',
        message: err.response?.data?.message || 'Could not create branch. Please check required fields.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const canProceed = () => {
    if (step === 0) return form.code.trim().length >= 2 && form.name.trim().length >= 2;
    return true;
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Branch Onboarding Wizard"
        title="Create New Academic Branch"
        subtitle="Configure branch identity, academic year capacity, coordinator, curriculum subjects, and classroom sections in one guided workflow."
        actions={
          <Link
            to="/dashboard/chairman/branches/all"
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to All Branches
          </Link>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* Progress Stepper */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[600px] gap-2">
          {STEPS.map((label, idx) => {
            const done = idx < step;
            const active = idx === step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => idx <= step && setStep(idx)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : done
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-50 text-slate-500'
                }`}
              >
                <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold bg-white/20 border border-current/20">
                  {done ? <Check className="w-3 h-3" /> : idx + 1}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Wizard Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
        {step === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Code *</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. MPC, BIPC, MEC, CEC"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Branch Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Mathematics, Physics, Chemistry"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Display Name</label>
              <input
                type="text"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                placeholder="Optional website display title"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input
                type="text"
                value={form.branchCategory}
                onChange={(e) => setForm({ ...form, branchCategory: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                <option value="">-- Optional Department --</option>
                {refs.departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Program Duration (Years)</label>
              <input
                type="number"
                min={1}
                max={6}
                value={form.durationYears}
                onChange={(e) => setForm({ ...form, durationYears: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Eligibility Criteria</label>
              <input
                type="text"
                value={form.eligibilityCriteria}
                onChange={(e) => setForm({ ...form, eligibilityCriteria: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Curriculum focus, competitive tracks, career pathways..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.showOnWebsite}
                  onChange={(e) => setForm({ ...form, showOnWebsite: e.target.checked })}
                />
                Publish on Public College Website
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold"
              >
                <option value="ACTIVE">Initial Status: ACTIVE</option>
                <option value="UNDER_REVIEW">UNDER REVIEW</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Academic Year</label>
              <select
                value={form.academicYearId}
                onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
              >
                {refs.academicYears.map((y) => (
                  <option key={y.id} value={y.id}>{y.name} ({y.status})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Seat Capacity</label>
              <input
                type="number"
                min={0}
                value={form.seatCapacity}
                onChange={(e) => setForm({ ...form, seatCapacity: Number(e.target.value), admissionCapacity: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Intake Quota</label>
              <input
                type="number"
                min={0}
                value={form.admissionCapacity}
                onChange={(e) => setForm({ ...form, admissionCapacity: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reserved / Management Quota</label>
              <input
                type="number"
                min={0}
                value={form.reservedCapacity}
                onChange={(e) => setForm({ ...form, reservedCapacity: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Min Attendance Required (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.minAttendancePercentage}
                onChange={(e) => setForm({ ...form, minAttendancePercentage: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Examination Pattern</label>
              <input
                type="text"
                value={form.examPattern}
                onChange={(e) => setForm({ ...form, examPattern: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Open Date</label>
              <input
                type="date"
                value={form.admissionOpenDate}
                onChange={(e) => setForm({ ...form, admissionOpenDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Close Date</label>
              <input
                type="date"
                value={form.admissionCloseDate}
                onChange={(e) => setForm({ ...form, admissionCloseDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="md:col-span-2 flex items-center gap-6 pt-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isAvailableInYear}
                  onChange={(e) => setForm({ ...form, isAvailableInYear: e.target.checked })}
                />
                Available in Selected Academic Year
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isAdmissionOpen}
                  onChange={(e) => setForm({ ...form, isAdmissionOpen: e.target.checked })}
                />
                Admissions Open Immediately
              </label>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 max-w-xl">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Branch Coordinator / HOD</label>
              <select
                value={form.coordinatorFacultyId}
                onChange={(e) => setForm({ ...form, coordinatorFacultyId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold"
              >
                <option value="">-- Assign Later --</option>
                {refs.faculty.filter((f) => f.is_active !== false).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.full_name} ({f.employee_code || f.designation || 'Faculty'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Coordinator Role Title</label>
              <input
                type="text"
                value={form.coordinatorRoleTitle}
                onChange={(e) => setForm({ ...form, coordinatorRoleTitle: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Select Existing Master Subjects ({form.subjectIds.length} selected)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto p-1">
                {refs.subjects.map((s) => {
                  const checked = form.subjectIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer ${
                        checked ? 'border-blue-500 bg-blue-50 text-blue-900' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSubjectId(s.id)}
                      />
                      <span className="font-semibold">{s.name}</span>
                      <span className="text-[10px] text-slate-500 ml-auto">{s.code}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Or Add New Subjects to Catalog
                </h4>
                <button
                  type="button"
                  onClick={addNewSubjectRow}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Subject Row
                </button>
              </div>
              {form.newSubjects.map((ns, idx) => (
                <div key={idx} className="grid grid-cols-2 md:grid-cols-5 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <input
                    placeholder="Code (e.g. PHY1)"
                    value={ns.code}
                    onChange={(e) => {
                      const next = [...form.newSubjects];
                      next[idx].code = e.target.value.toUpperCase();
                      setForm({ ...form, newSubjects: next });
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                  />
                  <input
                    placeholder="Subject Name"
                    value={ns.name}
                    onChange={(e) => {
                      const next = [...form.newSubjects];
                      next[idx].name = e.target.value;
                      setForm({ ...form, newSubjects: next });
                    }}
                    className="md:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                  />
                  <input
                    type="number"
                    placeholder="Max Marks"
                    value={ns.totalMarks}
                    onChange={(e) => {
                      const next = [...form.newSubjects];
                      next[idx].totalMarks = Number(e.target.value);
                      setForm({ ...form, newSubjects: next });
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, newSubjects: form.newSubjects.filter((_, i) => i !== idx) })
                    }
                    className="inline-flex items-center justify-center rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Initial Branch Sections
              </h4>
              <button
                type="button"
                onClick={addSectionRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
              >
                <Plus className="w-3.5 h-3.5" /> Add Section
              </button>
            </div>
            {form.sections.map((sec, idx) => (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-5 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <input
                  placeholder="Section Name (e.g. Section A)"
                  value={sec.name}
                  onChange={(e) => {
                    const next = [...form.sections];
                    next[idx].name = e.target.value;
                    setForm({ ...form, sections: next });
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white font-semibold"
                />
                <input
                  type="number"
                  placeholder="Capacity"
                  value={sec.capacity}
                  onChange={(e) => {
                    const next = [...form.sections];
                    next[idx].capacity = Number(e.target.value);
                    setForm({ ...form, sections: next });
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                />
                <select
                  value={sec.yearId}
                  onChange={(e) => {
                    const next = [...form.sections];
                    next[idx].yearId = Number(e.target.value);
                    setForm({ ...form, sections: next });
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                >
                  {(refs.studyYears.length ? refs.studyYears : [{ id: 1, name: '1st Year' }, { id: 2, name: '2nd Year' }]).map((sy) => (
                    <option key={sy.id} value={sy.id}>{sy.name}</option>
                  ))}
                </select>
                <select
                  value={sec.classTeacherId}
                  onChange={(e) => {
                    const next = [...form.sections];
                    next[idx].classTeacherId = e.target.value;
                    setForm({ ...form, sections: next });
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                >
                  <option value="">-- Class Teacher (Optional) --</option>
                  {refs.faculty.filter((f) => f.is_active !== false).map((f) => (
                    <option key={f.id} value={f.id}>{f.full_name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, sections: form.sections.filter((_, i) => i !== idx) })}
                  className="inline-flex items-center justify-center rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1" /> Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-6">
            {customFields.length > 0 && (
              <div className="space-y-3 border-b border-slate-100 pb-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Custom Branch Metadata Fields</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {customFields.map((cf) => (
                    <div key={cf.id}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {cf.field_label} {cf.is_required ? '*' : ''}
                      </label>
                      <input
                        type={cf.field_type === 'number' ? 'number' : cf.field_type === 'date' ? 'date' : 'text'}
                        placeholder={cf.placeholder || ''}
                        value={form.customValues[cf.id] ?? cf.default_value ?? ''}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            customValues: { ...form.customValues, [cf.id]: e.target.value },
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 uppercase font-bold text-[10px]">Branch Identity</span>
                <div className="font-bold text-slate-900 text-sm mt-1">{form.code} — {form.name}</div>
                <div className="text-slate-600 mt-0.5">{form.durationYears} Years • {form.status}</div>
              </div>
              <div>
                <span className="text-slate-400 uppercase font-bold text-[10px]">Capacity & Admissions</span>
                <div className="font-bold text-slate-900 text-sm mt-1">
                  {form.seatCapacity} Seats ({form.admissionCapacity} Admission Quota)
                </div>
                <div className="text-slate-600 mt-0.5">
                  Admissions: {form.isAdmissionOpen ? 'Open' : 'Closed'}
                </div>
              </div>
              <div>
                <span className="text-slate-400 uppercase font-bold text-[10px]">Curriculum & Sections</span>
                <div className="font-semibold text-slate-800 mt-1">
                  {form.subjectIds.length + form.newSubjects.filter((s) => s.code).length} Subjects • {form.sections.filter((s) => s.name).length} Sections
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              disabled={!canProceed()}
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-40"
            >
              Next Step <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {submitting ? 'Creating Branch...' : 'Create & Launch Branch'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
