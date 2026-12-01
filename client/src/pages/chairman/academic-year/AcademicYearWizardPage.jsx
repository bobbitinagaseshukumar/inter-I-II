import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronRight, ChevronLeft, Plus, Trash2, Calendar, Save } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

const WIZARD_STEPS = [
  '1. Basic Info',
  '2. Academic Structure',
  '3. Branches & Sections',
  '4. Admissions Calendar',
  '5. Examinations',
  '6. Fee Calendar',
  '7. Review & Create',
];

export const AcademicYearWizardPage = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [masterBranches, setMasterBranches] = useState([]);
  const [masterSections, setMasterSections] = useState([]);

  const [form, setForm] = useState({
    name: '2027-2028',
    code: 'AY-2027-28',
    start_date: '2027-06-01',
    end_date: '2028-03-31',
    description: '',
    status: 'UPCOMING',
    institution_id: 1,
    settings: {
      academic_structure_type: 'annual_terms',
      total_terms: 2,
      working_days_per_week: 6,
      weekly_holidays: ['Sunday'],
      college_start_time: '08:30',
      college_end_time: '16:30',
      break_start_time: '12:45',
      break_end_time: '13:30',
      admission_open_date: '2027-03-15',
      admission_close_date: '2027-06-30',
      admission_instructions: 'Merit & entrance qualification verification at Admissions Desk.',
      admission_prospectus_url: '',
      admission_contact_info: 'admissions@apexcollege.edu.in • +91 (040) 2345-6789',
      exam_schedules: [
        { name: 'Unit Test 1', type: 'unit_test', start_date: '2027-08-10', end_date: '2027-08-14', result_date: '2027-08-22' },
        { name: 'Half-Yearly Examination', type: 'half_yearly', start_date: '2027-11-15', end_date: '2027-11-24', result_date: '2027-12-05' },
        { name: 'Final Examination', type: 'final', start_date: '2028-02-20', end_date: '2028-03-15', result_date: '2028-03-28' },
      ],
      fee_open_date: '2027-06-01',
      fee_close_date: '2028-02-28',
      fee_installment_plan: [
        { name: 'Installment 1 (Tuition & Admission)', due_date: '2027-06-20', reminder_date: '2027-06-10', late_fee_policy: 'Rs 100/week after 7-day grace' },
        { name: 'Installment 2 (Term 2)', due_date: '2027-11-10', reminder_date: '2027-11-01', late_fee_policy: 'Rs 100/week after 7-day grace' },
      ],
    },
    periods: [
      { period_name: 'Term 1', period_code: 'AY27-T1', period_type: 'term', start_date: '2027-06-01', end_date: '2027-10-31', display_order: 1 },
      { period_name: 'Term 2', period_code: 'AY27-T2', period_type: 'term', start_date: '2027-11-01', end_date: '2028-03-31', display_order: 2 },
    ],
    branches: [],
    sections: [],
  });

  useEffect(() => {
    Promise.allSettled([
      apiClient.get('/academics/branches'),
      apiClient.get('/academics/sections'),
    ]).then(([bRes, sRes]) => {
      if (bRes.status === 'fulfilled' && Array.isArray(bRes.value?.data)) {
        setMasterBranches(bRes.value.data);
        setForm((prev) => ({
          ...prev,
          branches: bRes.value.data.map((b) => ({
            branch_id: b.id,
            code: b.code,
            name: b.name,
            is_active: b.is_active !== false,
            coordinator_name: b.coordinator_name || '',
            section_capacity: b.seat_capacity || 60,
          })),
        }));
      }
      if (sRes.status === 'fulfilled' && Array.isArray(sRes.value?.data)) {
        setMasterSections(sRes.value.data);
        setForm((prev) => ({
          ...prev,
          sections: sRes.value.data.map((s) => ({
            section_id: s.id,
            branch_id: s.branch_id,
            name: s.name,
            branch_code: s.branch_code,
            is_active: s.is_active !== false,
            student_capacity: s.max_capacity || 60,
            class_teacher_name: s.class_teacher_name || '',
          })),
        }));
      }
    });
  }, []);

  const autoGenerateCode = (yearName) => {
    const nums = yearName.match(/\d{4}/g);
    if (nums && nums.length >= 2) return `AY-${nums[0]}-${nums[1].slice(-2)}`;
    return `AY-${yearName.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase()}`;
  };

  const setSetting = (patch) => setForm((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));

  const validateCurrentStep = () => {
    if (step === 0) {
      if (!form.name.trim() || !form.code.trim()) return 'Academic Year Name and Code are required.';
      if (!form.start_date || !form.end_date) return 'Start Date and End Date are required.';
      if (new Date(form.end_date) <= new Date(form.start_date)) return 'End Date must be strictly after Start Date.';
    }
    return null;
  };

  const handleNext = () => {
    const err = validateCurrentStep();
    if (err) {
      setNotice({ type: 'error', message: err });
      return;
    }
    setNotice(null);
    setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1));
  };

  const handleSubmit = async (saveAsDraft = false) => {
    const err = validateCurrentStep();
    if (err) {
      setNotice({ type: 'error', message: err });
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        status: saveAsDraft ? 'DRAFT' : form.status,
      };
      const res = await apiClient.post('/academic-years', payload);
      const createdYear = res?.data;
      setNotice({ type: 'success', message: `Academic Year "${createdYear?.name || form.name}" created cleanly.` });
      setTimeout(() => {
        navigate(`/dashboard/chairman/academic-years/configuration?yearId=${createdYear?.id || ''}`);
      }, 600);
    } catch (e) {
      setNotice({ type: 'error', message: e?.message || 'Unable to create academic year.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Academic Institution Setup • Guided Creation Wizard"
        title="Create New Academic Year"
        subtitle="Configure basic session dates, academic terms, year-wise branch availability, admissions window, examination calendar, and fee due dates inside an atomic database transaction."
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* Horizontal 7-Step Stepper */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {WIZARD_STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => idx <= step && setStep(idx)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                step === idx
                  ? 'bg-blue-600 text-white'
                  : idx < step
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-slate-50 text-slate-400'
              }`}
            >
              {idx < step && <Check className="w-3.5 h-3.5" />}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Step Content */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5 text-xs">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">Step 1: Basic Academic Year Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Academic Year Name *</label>
                <input
                  required
                  placeholder="2027-2028"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value, code: autoGenerateCode(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Academic Year Code *</label>
                <input
                  required
                  placeholder="AY-2027-28"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Initial Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="UPCOMING">UPCOMING</option>
                  <option value="DRAFT">DRAFT</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Start Date *</label>
                <input type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">End Date *</label>
                <input type="date" required value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Description / Notes</label>
                <input placeholder="Academic session description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">Step 2: Academic Structure, Timings & Periods</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Structure Model</label>
                <select value={form.settings.academic_structure_type} onChange={(e) => setSetting({ academic_structure_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="annual_terms">Annual Two-Term Pattern</option>
                  <option value="semesters">Semester Pattern</option>
                  <option value="trimesters">Trimester / Quarterly</option>
                  <option value="custom">Custom Institutional Cycle</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Working Days / Week</label>
                <input type="number" min={1} max={7} value={form.settings.working_days_per_week} onChange={(e) => setSetting({ working_days_per_week: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">College Start Time</label>
                <input type="time" value={form.settings.college_start_time} onChange={(e) => setSetting({ college_start_time: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">College End Time</label>
                <input type="time" value={form.settings.college_end_time} onChange={(e) => setSetting({ college_end_time: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">Configured Terms / Periods</span>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, periods: [...form.periods, { period_name: `Term ${form.periods.length + 1}`, period_code: `${form.code}-T${form.periods.length + 1}`, period_type: 'term', start_date: form.start_date, end_date: form.end_date, display_order: form.periods.length + 1 }] })}
                  className="text-blue-600 font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Term / Period
                </button>
              </div>
              {form.periods.map((p, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <input value={p.period_name} onChange={(e) => { const next = [...form.periods]; next[idx].period_name = e.target.value; setForm({ ...form, periods: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                  <input type="date" value={p.start_date} onChange={(e) => { const next = [...form.periods]; next[idx].start_date = e.target.value; setForm({ ...form, periods: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                  <input type="date" value={p.end_date} onChange={(e) => { const next = [...form.periods]; next[idx].end_date = e.target.value; setForm({ ...form, periods: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                  <button type="button" onClick={() => setForm({ ...form, periods: form.periods.filter((_, i) => i !== idx) })} className="text-rose-600 font-semibold text-right px-2">Remove</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">Step 3: Branch & Section Availability ({form.branches.length} Master Branches)</h2>
            <p className="text-slate-500">Disabling a branch or section for this academic year preserves all master and historical records untouched.</p>
            <div className="space-y-2.5">
              {form.branches.map((b, idx) => (
                <div key={b.branch_id} className="p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label className="flex items-center gap-2.5 font-bold text-slate-900">
                    <input
                      type="checkbox"
                      checked={b.is_active}
                      onChange={(e) => { const next = [...form.branches]; next[idx].is_active = e.target.checked; setForm({ ...form, branches: next }); }}
                    />
                    <span>{b.code} — {b.name}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      placeholder="Year Coordinator"
                      value={b.coordinator_name}
                      onChange={(e) => { const next = [...form.branches]; next[idx].coordinator_name = e.target.value; setForm({ ...form, branches: next }); }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                    />
                    <input
                      type="number"
                      min={1}
                      value={b.section_capacity}
                      onChange={(e) => { const next = [...form.branches]; next[idx].section_capacity = Number(e.target.value); setForm({ ...form, branches: next }); }}
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200"
                    />
                  </div>
                </div>
              ))}
              {masterBranches.length === 0 && <div className="text-slate-500">Loading existing master branches...</div>}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">Step 4: Year-Specific Admission Configuration</h2>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-medium">
              Configuring admission dates here does not automatically publish a public admission campaign. Campaigns are published separately inside Admissions Management.
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="font-semibold text-slate-700 block mb-1">Admission Opening Date</label><input type="date" value={form.settings.admission_open_date} onChange={(e) => setSetting({ admission_open_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold text-slate-700 block mb-1">Admission Closing Date</label><input type="date" value={form.settings.admission_close_date} onChange={(e) => setSetting({ admission_close_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold text-slate-700 block mb-1">Prospectus URL (Optional)</label><input placeholder="https://..." value={form.settings.admission_prospectus_url} onChange={(e) => setSetting({ admission_prospectus_url: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold text-slate-700 block mb-1">Admissions Contact Desk</label><input value={form.settings.admission_contact_info} onChange={(e) => setSetting({ admission_contact_info: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div className="sm:col-span-2"><label className="font-semibold text-slate-700 block mb-1">Admission Instructions</label><textarea rows={2} value={form.settings.admission_instructions} onChange={(e) => setSetting({ admission_instructions: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">Step 5: Examination Periods & Custom Schedules</h2>
              <button
                type="button"
                onClick={() => setSetting({ exam_schedules: [...form.settings.exam_schedules, { name: 'Custom Assessment', type: 'custom', start_date: form.start_date, end_date: form.end_date, result_date: form.end_date }] })}
                className="text-blue-600 font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Exam Cycle
              </button>
            </div>
            {form.settings.exam_schedules.map((ex, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 items-center">
                <input value={ex.name} onChange={(e) => { const next = [...form.settings.exam_schedules]; next[idx].name = e.target.value; setSetting({ exam_schedules: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white font-semibold" />
                <input value={ex.type} onChange={(e) => { const next = [...form.settings.exam_schedules]; next[idx].type = e.target.value; setSetting({ exam_schedules: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                <input type="date" value={ex.start_date} onChange={(e) => { const next = [...form.settings.exam_schedules]; next[idx].start_date = e.target.value; setSetting({ exam_schedules: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                <input type="date" value={ex.end_date} onChange={(e) => { const next = [...form.settings.exam_schedules]; next[idx].end_date = e.target.value; setSetting({ exam_schedules: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                <button type="button" onClick={() => setSetting({ exam_schedules: form.settings.exam_schedules.filter((_, i) => i !== idx) })} className="text-rose-600 inline-flex items-center justify-end gap-1 font-semibold">
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">Step 6: Fee Collection Calendar Configuration</h2>
              <button
                type="button"
                onClick={() => setSetting({ fee_installment_plan: [...form.settings.fee_installment_plan, { name: `Installment ${form.settings.fee_installment_plan.length + 1}`, due_date: form.end_date, reminder_date: form.start_date, late_fee_policy: 'Standard policy' }] })}
                className="text-blue-600 font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Installment Window
              </button>
            </div>
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 font-medium">
              Calendar configuration only. No student fee assignments or payment invoices are generated automatically from this step.
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="font-semibold text-slate-700 block mb-1">Collection Opening Date</label><input type="date" value={form.settings.fee_open_date} onChange={(e) => setSetting({ fee_open_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold text-slate-700 block mb-1">Collection Closing Date</label><input type="date" value={form.settings.fee_close_date} onChange={(e) => setSetting({ fee_close_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
            {form.settings.fee_installment_plan.map((inst, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 items-center">
                <input value={inst.name} onChange={(e) => { const next = [...form.settings.fee_installment_plan]; next[idx].name = e.target.value; setSetting({ fee_installment_plan: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white font-semibold" />
                <input type="date" value={inst.due_date} onChange={(e) => { const next = [...form.settings.fee_installment_plan]; next[idx].due_date = e.target.value; setSetting({ fee_installment_plan: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                <input value={inst.late_fee_policy} onChange={(e) => { const next = [...form.settings.fee_installment_plan]; next[idx].late_fee_policy = e.target.value; setSetting({ fee_installment_plan: next }); }} className="px-2.5 py-1.5 rounded border border-slate-200 bg-white" />
                <button type="button" onClick={() => setSetting({ fee_installment_plan: form.settings.fee_installment_plan.filter((_, i) => i !== idx) })} className="text-rose-600 font-semibold text-right">Remove</button>
              </div>
            ))}
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">Step 7: Review & Transactional Creation Summary</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-900">Session Identity</div>
                <div>Name: <strong>{form.name}</strong> ({form.code})</div>
                <div>Period: <strong>{form.start_date} → {form.end_date}</strong></div>
                <div>Structure: <strong>{form.settings.academic_structure_type}</strong> ({form.periods.length} terms)</div>
                <div>Sections Master Count: <strong>{masterSections.length}</strong></div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-900">Branches, Exams & Fee Calendars</div>
                <div>Enabled Branches: <strong>{form.branches.filter((b) => b.is_active).length} / {form.branches.length}</strong></div>
                <div>Admission Window: <strong>{form.settings.admission_open_date} → {form.settings.admission_close_date}</strong></div>
                <div>Exam Schedules: <strong>{form.settings.exam_schedules.length} cycles</strong></div>
                <div>Fee Installment Windows: <strong>{form.settings.fee_installment_plan.length} dates</strong></div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold text-slate-700"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
            >
              <Save className="w-3.5 h-3.5" /> Save Draft
            </button>

            {step < WIZARD_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                <span>Next</span> <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(false)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold"
              >
                <Calendar className="w-4 h-4" />
                <span>{submitting ? 'Creating Year...' : 'Create Academic Year'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AcademicYearWizardPage;
