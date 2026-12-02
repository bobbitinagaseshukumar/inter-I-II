import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Plus, Trash2, ArrowRight, ArrowLeft, Globe, Save } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

const STEPS = [
  '1. Academic Year',
  '2. Campaign Details',
  '3. Branch & Capacity',
  '4. Section Capacity',
  '5. Form Fields',
  '6. Documents',
  '7. Application Fee',
  '8. Preview & Publish',
];

const DEFAULT_DOCS = [
  { documentKey: 'photo', documentName: 'Student Passport Photograph', isRequired: true, verificationRequired: true, allowedFormats: ['jpg', 'jpeg', 'png'], maximumFileSize: 2097152, allowMultiple: false },
  { documentKey: 'marks_memo', documentName: 'Previous School Marks Memo / SSC GPA', isRequired: true, verificationRequired: true, allowedFormats: ['pdf', 'jpg', 'jpeg', 'png'], maximumFileSize: 5242880, allowMultiple: false },
  { documentKey: 'transfer_certificate', documentName: 'Transfer Certificate (TC)', isRequired: true, verificationRequired: true, allowedFormats: ['pdf', 'jpg', 'jpeg', 'png'], maximumFileSize: 5242880, allowMultiple: false },
  { documentKey: 'aadhaar_id', documentName: 'Aadhaar / Identity Proof', isRequired: false, verificationRequired: true, allowedFormats: ['pdf', 'jpg', 'jpeg', 'png'], maximumFileSize: 5242880, allowMultiple: false },
];

export const AdmissionPublishWizardPage = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const editCampaignId = params.get('campaignId');

  const [step, setStep] = useState(0);
  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], feeStructures: [] });
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    academicYearId: '',
    campaignName: '',
    title: '',
    code: '',
    description: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10),
    openingTime: '09:00',
    closingTime: '18:00',
    contactEmail: '',
    contactPhone: '',
    officeAddress: '',
    bannerUrl: '',
    brochureUrl: '',
    prospectusUrl: '',
    eligibilityDocumentUrl: '',
    instructions: '',
    termsAndConditions: '',
    showSeatsPublicly: true,
    paymentRequired: false,
    paymentDeadline: '',
    refundPolicy: '',
    applicationFee: 500,
    admissionFee: 5000,
    selectionMethod: 'merit',
    requiresTest: false,
    requiresInterview: false,
    branchConfigurations: [],
    sectionConfigurations: [],
    formFields: [],
    documentRequirements: DEFAULT_DOCS,
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await apiClient.get('/admissions/reference-options');
        const data = res?.data || {};
        setRefs(data);

        if (editCampaignId) {
          const campRes = await apiClient.get(`/admissions/campaigns/${editCampaignId}`);
          const c = campRes?.data;
          if (c) {
            setForm((prev) => ({
              ...prev,
              academicYearId: c.academic_year_id || '',
              campaignName: c.campaign_name || c.title || '',
              title: c.title || '',
              code: c.code || '',
              description: c.description || '',
              startDate: String(c.start_date || '').slice(0, 10),
              endDate: String(c.end_date || '').slice(0, 10),
              openingTime: c.opening_time || '09:00',
              closingTime: c.closing_time || '18:00',
              contactEmail: c.contact_email || '',
              contactPhone: c.contact_phone || '',
              officeAddress: c.office_address || '',
              bannerUrl: c.banner_url || '',
              brochureUrl: c.brochure_url || '',
              prospectusUrl: c.prospectus_url || '',
              eligibilityDocumentUrl: c.eligibility_document_url || '',
              instructions: c.instructions || '',
              termsAndConditions: c.terms_and_conditions || '',
              showSeatsPublicly: c.show_seats_publicly !== false,
              paymentRequired: Boolean(c.payment_required),
              paymentDeadline: c.payment_deadline ? String(c.payment_deadline).slice(0, 10) : '',
              refundPolicy: c.refund_policy || '',
              applicationFee: Number(c.application_fee ?? 500),
              admissionFee: Number(c.admission_fee ?? 5000),
              selectionMethod: c.selection_method || 'merit',
              requiresTest: Boolean(c.requires_test),
              requiresInterview: Boolean(c.requires_interview),
              branchConfigurations: (c.branchConfigurations || []).map((bc) => ({
                branchId: bc.branch_id,
                admissionCapacity: bc.admission_capacity,
                applicationFeeId: bc.application_fee_id || '',
                applicationFeeAmount: bc.application_fee_amount ?? c.application_fee ?? 500,
                instructions: bc.instructions || '',
                isAvailable: bc.is_available !== false,
              })),
              sectionConfigurations: (c.sectionConfigurations || []).map((sc) => ({
                sectionId: sc.section_id,
                admissionCapacity: sc.admission_capacity,
                isAvailable: sc.is_available !== false,
              })),
              formFields: (c.formFields || []).map((f) => ({
                fieldName: f.field_name,
                fieldKey: f.field_key,
                fieldType: f.field_type,
                fieldDescription: f.field_description || '',
                isRequired: Boolean(f.is_required),
                options: Array.isArray(f.options) ? f.options : [],
                displayOrder: f.display_order || 0,
              })),
              documentRequirements: (c.documentRequirements || []).length
                ? c.documentRequirements.map((d) => ({
                    documentKey: d.document_key,
                    documentName: d.document_name,
                    description: d.description || '',
                    isRequired: d.is_required !== false,
                    verificationRequired: d.verification_required !== false,
                    allowedFormats: Array.isArray(d.allowed_formats) ? d.allowed_formats : ['pdf', 'jpg', 'jpeg', 'png'],
                    maximumFileSize: Number(d.maximum_file_size || 5242880),
                    allowMultiple: Boolean(d.allow_multiple),
                  }))
                : DEFAULT_DOCS,
            }));
          }
        } else {
          const curAy = (data.academicYears || []).find((y) => y.is_current) || data.academicYears?.[0];
          const activeBranches = (data.branches || []).filter((b) => b.is_active);
          setForm((prev) => ({
            ...prev,
            academicYearId: curAy?.id || '',
            title: curAy ? `Online Admissions ${curAy.name}` : 'Online Admissions',
            campaignName: curAy ? `Admissions ${curAy.name}` : '',
            contactEmail: data.collegeSettings?.contact_email || '',
            contactPhone: data.collegeSettings?.contact_phone || '',
            branchConfigurations: activeBranches.map((b) => ({
              branchId: b.id,
              admissionCapacity: Number(b.default_capacity || 120),
              applicationFeeId: '',
              applicationFeeAmount: 500,
              instructions: b.description || '',
              isAvailable: true,
            })),
          }));
        }
      } catch (err) {
        setNotice({ type: 'error', message: err?.message || 'Failed to load configuration metadata' });
      }
    })();
  }, [editCampaignId]);

  const toggleBranch = (branch) => {
    const exists = form.branchConfigurations.find((bc) => Number(bc.branchId) === Number(branch.id));
    if (exists) {
      setForm({ ...form, branchConfigurations: form.branchConfigurations.filter((bc) => Number(bc.branchId) !== Number(branch.id)) });
    } else {
      setForm({
        ...form,
        branchConfigurations: [
          ...form.branchConfigurations,
          { branchId: branch.id, admissionCapacity: Number(branch.default_capacity || 60), applicationFeeAmount: form.applicationFee, instructions: '', isAvailable: true },
        ],
      });
    }
  };

  const toggleSection = (sec) => {
    const exists = form.sectionConfigurations.find((sc) => Number(sc.sectionId) === Number(sec.id));
    if (exists) {
      setForm({ ...form, sectionConfigurations: form.sectionConfigurations.filter((sc) => Number(sc.sectionId) !== Number(sec.id)) });
    } else {
      setForm({
        ...form,
        sectionConfigurations: [
          ...form.sectionConfigurations,
          { sectionId: sec.id, admissionCapacity: Number(sec.max_admission_capacity || 60), isAvailable: true },
        ],
      });
    }
  };

  const handleSave = async (targetStatus) => {
    setSubmitting(true);
    setNotice(null);
    try {
      const payload = {
        ...form,
        academicYearId: Number(form.academicYearId),
        status: targetStatus,
        branchConfigurations: form.branchConfigurations.map((b) => ({
          ...b,
          branchId: Number(b.branchId),
          admissionCapacity: Number(b.admissionCapacity),
          applicationFeeId: b.applicationFeeId ? Number(b.applicationFeeId) : null,
          applicationFeeAmount: b.applicationFeeAmount !== '' ? Number(b.applicationFeeAmount) : null,
        })),
        sectionConfigurations: form.sectionConfigurations.map((s) => ({
          ...s,
          sectionId: Number(s.sectionId),
          admissionCapacity: Number(s.admissionCapacity),
        })),
      };
      if (editCampaignId) {
        await apiClient.patch(`/admissions/campaigns/${editCampaignId}`, payload);
        setNotice({ type: 'success', message: `Campaign updated (${targetStatus}) cleanly.` });
      } else {
        await apiClient.post('/admissions/campaigns', payload, { headers: { 'Idempotency-Key': `camp-${Date.now()}` } });
        setNotice({ type: 'success', message: `Admission campaign saved (${targetStatus}) cleanly.` });
      }
      setTimeout(() => navigate('/dashboard/chairman/admissions/campaigns'), 900);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save admission campaign' });
    } finally {
      setSubmitting(false);
    }
  };

  const totalSeats = form.branchConfigurations.reduce((s, b) => s + Number(b.admissionCapacity || 0), 0);
  const aySections = (refs.sections || []).filter((s) => !form.academicYearId || Number(s.academic_year_id) === Number(form.academicYearId));

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Admission Publishing • 8-Step Configuration Wizard"
        title={editCampaignId ? 'Edit Admission Campaign Configuration' : 'Publish New Admission Campaign'}
        subtitle="Configure academic year, intake dates, eligible branches, section capacities, dynamic form fields, document rules, and fee policies."
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* Stepper Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-2 min-w-max">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                step === idx ? 'bg-blue-600 text-white shadow-xs' : idx < step ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {idx < step && <Check className="w-3.5 h-3.5" />}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Step Content */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs text-xs space-y-5">
        {step === 0 && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-900">Step 1: Select Target Academic Year</h3>
            <p className="text-slate-500">Admissions connect directly to canonical Academic Years without duplicating records.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(refs.academicYears || []).map((ay) => (
                <button
                  key={ay.id}
                  type="button"
                  onClick={() => setForm({ ...form, academicYearId: ay.id, title: form.title || `Online Admissions ${ay.name}` })}
                  className={`p-4 rounded-xl border text-left transition ${
                    Number(form.academicYearId) === Number(ay.id) ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-100' : 'border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">{ay.name}</span>
                    {ay.is_current && <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">CURRENT</span>}
                  </div>
                  <p className="text-slate-500 mt-1">{String(ay.start_date).slice(0, 10)} → {String(ay.end_date).slice(0, 10)}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-900">Step 2: Admission Campaign Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Admission Title *</label>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Campaign Name</label>
                <input value={form.campaignName} onChange={(e) => setForm({ ...form, campaignName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Campaign Code (Optional auto)</label>
                <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="ADM-2027-GEN" className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Admission Start Date *</label>
                <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Admission End Date *</label>
                <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Open Time</label>
                  <input type="time" value={form.openingTime} onChange={(e) => setForm({ ...form, openingTime: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Close Time</label>
                  <input type="time" value={form.closingTime} onChange={(e) => setForm({ ...form, closingTime: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200" />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Contact Email</label>
                <input value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Contact Phone</label>
                <input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Selection Method</label>
                <select value={form.selectionMethod} onChange={(e) => setForm({ ...form, selectionMethod: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="merit">Academic Merit</option>
                  <option value="entrance_test">Entrance Test + Merit</option>
                  <option value="interview">Personal Interview</option>
                  <option value="first_come">First Come Verified</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Prospectus PDF URL</label>
                <input value={form.prospectusUrl} onChange={(e) => setForm({ ...form, prospectusUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Campaign Banner Image URL</label>
                <input value={form.bannerUrl} onChange={(e) => setForm({ ...form, bannerUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Office Address</label>
                <input value={form.officeAddress} onChange={(e) => setForm({ ...form, officeAddress: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Instructions & Eligibility Summary</label>
              <textarea rows={3} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
              <input type="checkbox" checked={form.showSeatsPublicly} onChange={(e) => setForm({ ...form, showSeatsPublicly: e.target.checked })} />
              Display remaining branch seat counts on public /admissions portal
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Step 3: Branch Selection & Capacity</h3>
                <p className="text-slate-500">Select active branches from Branch Management and set intake seat limits.</p>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-800 font-bold">Total Intake Seats: {totalSeats}</div>
            </div>
            <div className="space-y-3">
              {(refs.branches || []).filter((b) => b.is_active).map((br) => {
                const cfg = form.branchConfigurations.find((x) => Number(x.branchId) === Number(br.id));
                return (
                  <div key={br.id} className={`p-4 rounded-xl border ${cfg ? 'border-blue-300 bg-blue-50/30' : 'border-slate-200 bg-slate-50/50'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 font-bold text-sm text-slate-900 cursor-pointer">
                        <input type="checkbox" checked={Boolean(cfg)} onChange={() => toggleBranch(br)} />
                        {br.code} — {br.name}
                      </label>
                      {cfg && (
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="flex items-center gap-1.5">
                            <span className="text-slate-600 font-semibold">Seats:</span>
                            <input
                              type="number"
                              min={0}
                              max={br.default_capacity || 1000}
                              value={cfg.admissionCapacity}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  branchConfigurations: form.branchConfigurations.map((x) =>
                                    Number(x.branchId) === Number(br.id) ? { ...x, admissionCapacity: Number(e.target.value) } : x
                                  ),
                                })
                              }
                              className="w-24 px-2 py-1 rounded border border-slate-200 bg-white font-bold"
                            />
                            <span className="text-[10px] text-slate-400">Max: {br.default_capacity}</span>
                          </label>
                          <label className="flex items-center gap-1.5">
                            <span className="text-slate-600 font-semibold">App Fee ₹:</span>
                            <input
                              type="number"
                              min={0}
                              value={cfg.applicationFeeAmount ?? form.applicationFee}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  branchConfigurations: form.branchConfigurations.map((x) =>
                                    Number(x.branchId) === Number(br.id) ? { ...x, applicationFeeAmount: Number(e.target.value) } : x
                                  ),
                                })
                              }
                              className="w-24 px-2 py-1 rounded border border-slate-200 bg-white"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-900">Step 4: Section-wise Admission Seat Allocation</h3>
            <p className="text-slate-500">Optional: map specific Sections from Section Management with admission seat quotas.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {aySections.map((sec) => {
                const cfg = form.sectionConfigurations.find((s) => Number(s.sectionId) === Number(sec.id));
                return (
                  <div key={sec.id} className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${cfg ? 'border-blue-300 bg-blue-50/30' : 'border-slate-200'}`}>
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                      <input type="checkbox" checked={Boolean(cfg)} onChange={() => toggleSection(sec)} />
                      <span>{sec.code} ({sec.name})</span>
                    </label>
                    {cfg && (
                      <input
                        type="number"
                        min={0}
                        max={sec.max_admission_capacity}
                        value={cfg.admissionCapacity}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            sectionConfigurations: form.sectionConfigurations.map((x) =>
                              Number(x.sectionId) === Number(sec.id) ? { ...x, admissionCapacity: Number(e.target.value) } : x
                            ),
                          })
                        }
                        className="w-20 px-2 py-1 rounded border border-slate-200 bg-white font-semibold"
                      />
                    )}
                  </div>
                );
              })}
              {aySections.length === 0 && <p className="text-slate-400">No sections configured for this academic year yet (Section assignment can still happen upon enrollment).</p>}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Step 5: Custom Application Form Fields</h3>
                <p className="text-slate-500">Standard student, parent, marks, and branch fields are built-in. Add custom campaign questions below.</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    formFields: [
                      ...form.formFields,
                      { fieldName: 'Hostel Preference', fieldKey: `custom_${form.formFields.length + 1}`, fieldType: 'text', isRequired: false, options: [], displayOrder: form.formFields.length + 1 },
                    ],
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Custom Field
              </button>
            </div>
            <div className="space-y-2.5">
              {form.formFields.map((f, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
                  <input
                    value={f.fieldName}
                    onChange={(e) => {
                      const next = [...form.formFields];
                      next[idx].fieldName = e.target.value;
                      setForm({ ...form, formFields: next });
                    }}
                    placeholder="Field Label"
                    className="px-2.5 py-1.5 rounded border border-slate-200"
                  />
                  <input
                    value={f.fieldKey}
                    onChange={(e) => {
                      const next = [...form.formFields];
                      next[idx].fieldKey = e.target.value;
                      setForm({ ...form, formFields: next });
                    }}
                    placeholder="field_key"
                    className="px-2.5 py-1.5 rounded border border-slate-200 font-mono"
                  />
                  <select
                    value={f.fieldType}
                    onChange={(e) => {
                      const next = [...form.formFields];
                      next[idx].fieldType = e.target.value;
                      setForm({ ...form, formFields: next });
                    }}
                    className="px-2.5 py-1.5 rounded border border-slate-200 bg-white"
                  >
                    <option value="text">Text</option>
                    <option value="number">Number</option>
                    <option value="date">Date</option>
                    <option value="dropdown">Dropdown</option>
                    <option value="radio">Radio</option>
                    <option value="checkbox">Checkbox</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={f.isRequired}
                      onChange={(e) => {
                        const next = [...form.formFields];
                        next[idx].isRequired = e.target.checked;
                        setForm({ ...form, formFields: next });
                      }}
                    />
                    Mandatory
                  </label>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, formFields: form.formFields.filter((_, i) => i !== idx) })}
                    className="text-rose-600 hover:underline justify-self-end inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              ))}
              {!form.formFields.length && <p className="text-slate-400">No extra custom fields added yet.</p>}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Step 6: Document Requirements</h3>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    documentRequirements: [
                      ...form.documentRequirements,
                      { documentKey: `doc_${form.documentRequirements.length + 1}`, documentName: 'Study Certificate', isRequired: false, verificationRequired: true, allowedFormats: ['pdf', 'jpg', 'jpeg', 'png'], maximumFileSize: 5242880, allowMultiple: false },
                    ],
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Document Rule
              </button>
            </div>
            <div className="space-y-2.5">
              {form.documentRequirements.map((d, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
                  <input
                    value={d.documentName}
                    onChange={(e) => {
                      const next = [...form.documentRequirements];
                      next[idx].documentName = e.target.value;
                      setForm({ ...form, documentRequirements: next });
                    }}
                    className="px-2.5 py-1.5 rounded border border-slate-200 sm:col-span-2"
                  />
                  <input
                    value={d.documentKey}
                    onChange={(e) => {
                      const next = [...form.documentRequirements];
                      next[idx].documentKey = e.target.value;
                      setForm({ ...form, documentRequirements: next });
                    }}
                    className="px-2.5 py-1.5 rounded border border-slate-200 font-mono"
                  />
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={d.isRequired}
                      onChange={(e) => {
                        const next = [...form.documentRequirements];
                        next[idx].isRequired = e.target.checked;
                        setForm({ ...form, documentRequirements: next });
                      }}
                    />
                    Mandatory
                  </label>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, documentRequirements: form.documentRequirements.filter((_, i) => i !== idx) })}
                    className="text-rose-600 hover:underline justify-self-end"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-900">Step 7: Application Fee & Gateway Policy</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Default Application Fee (₹)</label>
                <input type="number" min={0} value={form.applicationFee} onChange={(e) => setForm({ ...form, applicationFee: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Confirmation Admission Fee (₹)</label>
                <input type="number" min={0} value={form.admissionFee} onChange={(e) => setForm({ ...form, admissionFee: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Payment Deadline</label>
                <input type="date" value={form.paymentDeadline} onChange={(e) => setForm({ ...form, paymentDeadline: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
              <input type="checkbox" checked={form.paymentRequired} onChange={(e) => setForm({ ...form, paymentRequired: e.target.checked })} />
              Require verified application fee payment prior to approval / enrollment
            </label>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Fee Refund Policy</label>
              <textarea rows={2} value={form.refundPolicy} onChange={(e) => setForm({ ...form, refundPolicy: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-900">Step 8: Review Configuration & Publish</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div><span className="text-slate-500 block">Campaign Title</span><strong>{form.title}</strong></div>
              <div><span className="text-slate-500 block">Dates</span><strong>{form.startDate} → {form.endDate}</strong></div>
              <div><span className="text-slate-500 block">Configured Intake</span><strong>{form.branchConfigurations.length} branches · {totalSeats} seats</strong></div>
              <div><span className="text-slate-500 block">Custom Form Fields</span><strong>{form.formFields.length} extra fields</strong></div>
              <div><span className="text-slate-500 block">Document Checklist</span><strong>{form.documentRequirements.length} requirements</strong></div>
              <div><span className="text-slate-500 block">Application Fee</span><strong>₹{form.applicationFee}</strong></div>
            </div>
            <div className="flex flex-wrap gap-3 justify-end pt-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSave('DRAFT')}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" /> Save Draft
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSave('PUBLISHED')}
                className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1.5 shadow-xs"
              >
                <Globe className="w-4 h-4" /> {submitting ? 'Publishing...' : 'Publish Admission Campaign'}
              </button>
            </div>
          </div>
        )}

        {/* Footer Step Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 disabled:opacity-40 inline-flex items-center gap-1.5 font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Previous
          </button>
          {step < STEPS.length - 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5"
            >
              Next Step <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdmissionPublishWizardPage;
