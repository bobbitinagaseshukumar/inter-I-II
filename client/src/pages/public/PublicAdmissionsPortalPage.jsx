import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Calendar,
  Phone,
  Mail,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Search,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import apiClient from '../../api/client';

const APPLY_STEPS = [
  '1. Student Details',
  '2. Parent Details',
  '3. Academic Details',
  '4. Branch Preference',
  '5. Documents',
  '6. Review',
  '7. Confirmation',
];

const isValidPhone = (val) => /^\+?\d[\d\s-]{8,14}$/.test(String(val || '').trim());

export const PublicAdmissionsPortalPage = ({ mode = 'portal' }) => {
  const [loading, setLoading] = useState(true);
  const [publicData, setPublicData] = useState({ active: false, college: {}, campaigns: [] });
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [applyMode, setApplyMode] = useState(mode === 'apply');
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submittedApp, setSubmittedApp] = useState(null);

  // Tracking State
  const [trackForm, setTrackForm] = useState({ applicationNumber: '', contact: '', otp: '' });
  const [otpSent, setOtpSent] = useState(false);
  const [trackingResult, setTrackingResult] = useState(null);

  const [form, setForm] = useState({
    studentFullName: '',
    dateOfBirth: '',
    gender: '',
    applicantEmail: '',
    applicantPhone: '',
    permanentAddress: '',
    fatherName: '',
    fatherPhone: '',
    motherName: '',
    parentEmail: '',
    parentOccupation: '',
    previousSchool: '',
    previousBoard: 'SSC State Board',
    previousClass: '10th / SSC',
    previousPassingYear: new Date().getFullYear(),
    tenthGpaOrMarks: '',
    previousPercentage: '',
    preferredBranchId: '',
    secondPreferenceBranchId: '',
    targetYearId: 1,
    customFieldValues: {},
    documents: [],
  });

  useEffect(() => {
    setApplyMode(mode === 'apply');
  }, [mode]);

  useEffect(() => {
    if (mode === 'track') {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const res = await apiClient.get('/admissions/public');
        const data = res?.data && typeof res.data === 'object' ? res.data : { active: false, college: {}, campaigns: [] };
        const campaigns = Array.isArray(data.campaigns) ? data.campaigns : [];
        setPublicData({ ...data, campaigns });
        const preferred =
          campaigns.find(
            (c) => !String(c.code || '').startsWith('ADM-TST-') && Array.isArray(c.branchConfigurations) && c.branchConfigurations.length > 0
          ) ||
          campaigns.find((c) => Array.isArray(c.branchConfigurations) && c.branchConfigurations.length > 0) ||
          campaigns[0] ||
          null;
        if (preferred) {
          setSelectedCampaign(preferred);
          const firstBr = preferred.branchConfigurations?.[0]?.branch_id || '';
          setForm((f) => ({ ...f, preferredBranchId: firstBr ? String(firstBr) : '' }));
        }
      } catch (err) {
        setError(err?.message || 'Unable to load public admissions portal.');
      } finally {
        setLoading(false);
      }
    })();
  }, [mode]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (error) setError('');
  };

  const validateStep = (targetStep) => {
    const errs = {};
    if (targetStep === 0) {
      if (!form.studentFullName.trim()) errs.studentFullName = 'Student full name is required';
      if (!form.dateOfBirth) errs.dateOfBirth = 'Date of birth is required';
      if (!form.gender) errs.gender = 'Please select gender';
      if (!isValidPhone(form.applicantPhone)) errs.applicantPhone = 'Enter a valid 10-digit mobile number';
      if (form.applicantEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.applicantEmail.trim())) {
        errs.applicantEmail = 'Enter a valid email address';
      }
      if (!form.permanentAddress.trim()) errs.permanentAddress = 'Residential address is required';
    } else if (targetStep === 1) {
      if (!form.fatherName.trim()) errs.fatherName = 'Father / Guardian name is required';
      if (!isValidPhone(form.fatherPhone)) errs.fatherPhone = 'Enter a valid 10-digit mobile number';
      if (form.parentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.parentEmail.trim())) {
        errs.parentEmail = 'Enter a valid parent email';
      }
    } else if (targetStep === 2) {
      if (!form.previousSchool.trim()) errs.previousSchool = 'Previous school name is required';
      if (!form.tenthGpaOrMarks.trim()) errs.tenthGpaOrMarks = '10th / SSC GPA or Marks is required';
      if (form.previousPercentage !== '' && (Number(form.previousPercentage) < 0 || Number(form.previousPercentage) > 100)) {
        errs.previousPercentage = 'Percentage must be between 0 and 100';
      }
    } else if (targetStep === 3) {
      if (!form.preferredBranchId) errs.preferredBranchId = 'Please select your first preference branch';
      for (const ff of selectedCampaign?.formFields || []) {
        if (ff.is_required && !String(form.customFieldValues[ff.field_key] || '').trim()) {
          errs[`cf_${ff.field_key}`] = `${ff.field_name} is required`;
        }
      }
    } else if (targetStep === 4) {
      for (const reqDoc of selectedCampaign?.documentRequirements || []) {
        if (reqDoc.is_required && !form.documents.some((d) => d.documentType === reqDoc.document_key)) {
          errs[`doc_${reqDoc.document_key}`] = `${reqDoc.document_name} is mandatory`;
        }
      }
    }

    setFieldErrors(errs);
    const keys = Object.keys(errs);
    if (keys.length > 0) {
      setError(`Please complete required details: ${errs[keys[0]]}.`);
      return false;
    }
    setError('');
    return true;
  };

  const handleNextStep = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(5, s + 1));
  };

  const handleFileAttach = async (docKey, docReqId, file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError(`File "${file.name}" exceeds 5MB limit.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result || '').split(',')[1] || '';
      setForm((prev) => ({
        ...prev,
        documents: [
          ...prev.documents.filter((d) => d.documentType !== docKey),
          {
            documentRequirementId: docReqId || null,
            documentType: docKey,
            originalFilename: file.name,
            mimeType: file.type || 'application/pdf',
            fileSizeBytes: file.size,
            dataBase64: base64,
          },
        ],
      }));
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[`doc_${docKey}`];
        return next;
      });
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const handleFinalSubmit = async () => {
    for (let check = 0; check <= 4; check++) {
      if (!validateStep(check)) {
        setStep(check);
        return;
      }
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await apiClient.post(
        '/admissions/apply',
        {
          ...form,
          campaignId: selectedCampaign.id,
          academicYearId: selectedCampaign.academic_year_id,
          preferredBranchId: Number(form.preferredBranchId),
          secondPreferenceBranchId: form.secondPreferenceBranchId ? Number(form.secondPreferenceBranchId) : null,
          previousPercentage: form.previousPercentage ? Number(form.previousPercentage) : null,
          previousPassingYear: form.previousPassingYear ? Number(form.previousPassingYear) : null,
        },
        { headers: { 'Idempotency-Key': `pubapp-${Date.now()}` } }
      );
      setSubmittedApp(res?.data?.application || null);
      setStep(6);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Application submission failed. Please verify all required fields and documents.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiClient.post('/admissions/track/request-otp', {
        applicationNumber: trackForm.applicationNumber,
        contact: trackForm.contact,
      });
      setOtpSent(true);
    } catch (err) {
      setError(err?.message || 'Unable to verify contact for that application number');
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiClient.post('/admissions/track/verify-otp', trackForm);
      setTrackingResult(res?.data || null);
    } catch (err) {
      setError(err?.message || 'Invalid verification code');
    }
  };

  const inputCls = (errKey) =>
    `w-full max-w-full min-w-0 px-3 py-2 rounded-lg border text-xs bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
      fieldErrors[errKey] ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200 focus:border-blue-500'
    }`;

  if (mode === 'track') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Track Admission Application Status</h1>
              <p className="text-xs text-slate-500 mt-1">Verify with your Application Number and registered Mobile or Email OTP.</p>
            </div>
            <Link to="/admissions" className="text-xs font-semibold text-blue-600 hover:underline">← Back to Admissions</Link>
          </div>
          {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{error}</div>}
          {!trackingResult ? (
            <form onSubmit={otpSent ? handleVerifyOtp : handleRequestOtp} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Application Number *</label>
                  <input required value={trackForm.applicationNumber} onChange={(e) => setTrackForm({ ...trackForm, applicationNumber: e.target.value })} placeholder="APP-2026..." className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Registered Mobile or Email *</label>
                  <input required value={trackForm.contact} onChange={(e) => setTrackForm({ ...trackForm, contact: e.target.value })} placeholder="Mobile number or email" className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
              </div>
              {otpSent && (
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Enter 6-Digit Verification OTP *</label>
                  <input required value={trackForm.otp} onChange={(e) => setTrackForm({ ...trackForm, otp: e.target.value })} placeholder="6-digit OTP" className="w-48 px-3 py-2 rounded-lg border border-slate-200 font-mono" />
                </div>
              )}
              <button type="submit" className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                {otpSent ? 'Verify OTP & Check Status' : 'Send Verification OTP'}
              </button>
            </form>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono text-blue-700 font-bold">{trackingResult.application?.application_number}</span>
                  <h3 className="text-base font-bold text-slate-900">{trackingResult.application?.applicant_name}</h3>
                  <p className="text-slate-600">{trackingResult.application?.branch_name} ({trackingResult.application?.academic_year_name})</p>
                </div>
                <div className="text-right">
                  <span className="px-3 py-1 rounded-full bg-white border border-blue-200 font-bold text-blue-800">{trackingResult.application?.status}</span>
                  {trackingResult.application?.enrolled_admission_number && (
                    <p className="text-emerald-700 font-bold mt-1">Admission No: {trackingResult.application.enrolled_admission_number}</p>
                  )}
                </div>
              </div>
              {trackingResult.application?.correction_instructions && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                  <strong>Action Requested:</strong> {trackingResult.application.correction_instructions}
                </div>
              )}
              <div>
                <h4 className="font-bold text-slate-900 mb-2">Application Progress Timeline</h4>
                <div className="space-y-1.5">
                  {(trackingResult.timeline || []).map((t, i) => (
                    <div key={i} className="flex justify-between p-2 rounded bg-slate-50">
                      <span className="font-semibold">{t.new_status}</span>
                      <span className="text-slate-500">{String(t.created_at).slice(0, 16).replace('T', ' ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const college = publicData.college || {};

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6 animate-pulse">
        <div className="h-44 rounded-2xl bg-slate-200/80" />
        <div className="h-72 rounded-2xl bg-slate-100 border border-slate-200" />
      </div>
    );
  }

  if (!publicData.active || !selectedCampaign) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-xs space-y-4">
          <GraduationCap className="w-12 h-12 text-slate-400 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">{college.college_name || 'Admissions Portal'} — Admissions Closed</h1>
          <p className="text-xs text-slate-600 max-w-lg mx-auto">
            No online admission intake window is currently active. Applicants who already submitted can still track their application status below.
          </p>
          <Link to="/admissions/track" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
            <Search className="w-4 h-4" /> Track Existing Application
          </Link>
        </div>
      </div>
    );
  }

  const branchConfigs = selectedCampaign.branchConfigurations || [];
  const selectedFirstBranch = branchConfigs.find((b) => String(b.branch_id) === String(form.preferredBranchId));
  const selectedSecondBranch = branchConfigs.find((b) => String(b.branch_id) === String(form.secondPreferenceBranchId));

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-8 space-y-6 overflow-x-hidden">
      {/* Dynamic College-Branded Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-blue-900 text-white p-5 sm:p-8 shadow-sm min-w-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-blue-200 uppercase flex-wrap">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span className="break-words">{college.college_name || 'College Admissions'} · {selectedCampaign.academic_year_name}</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-bold leading-snug break-words">{selectedCampaign.title}</h1>
            <p className="text-xs sm:text-sm text-blue-100 max-w-2xl leading-relaxed">
              {selectedCampaign.description || selectedCampaign.instructions}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs text-blue-100">
              <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 shrink-0" /> {String(selectedCampaign.start_date).slice(0, 10)} → {String(selectedCampaign.end_date).slice(0, 10)}</span>
              {selectedCampaign.contact_phone && <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5 shrink-0" /> {selectedCampaign.contact_phone}</span>}
              {selectedCampaign.contact_email && <span className="inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5 shrink-0" /> {selectedCampaign.contact_email}</span>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link to="/admissions/track" className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold whitespace-nowrap">
              Track Application
            </Link>
            {!applyMode && (
              <button
                type="button"
                onClick={() => setApplyMode(true)}
                className="px-5 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold shadow-xs whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <span>Apply Online Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {!applyMode ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs items-start">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">Available Streams / Branches</h2>
            <div className={`grid grid-cols-1 gap-3 ${branchConfigs.length === 1 ? 'sm:grid-cols-1' : 'sm:grid-cols-2'}`}>
              {branchConfigs.map((bc) => {
                const seats = bc.remaining_seats;
                return (
                  <div key={bc.id} className="p-4 rounded-xl border border-slate-200 space-y-1.5 bg-slate-50/40">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900">{bc.branch_code} — {bc.branch_name}</span>
                      {seats !== null && seats !== undefined && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] whitespace-nowrap shrink-0">
                          {seats} {seats === 1 ? 'seat' : 'seats'} open
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600">{bc.instructions || bc.branch_description || 'Intermediate academic stream.'}</p>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">Required Documents Checklist</h2>
            <ul className="space-y-2">
              {(selectedCampaign.documentRequirements || []).map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100">
                  <span className="font-semibold text-slate-700">{d.document_name}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${d.is_required ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>
                    {d.is_required ? 'Mandatory' : 'Optional'}
                  </span>
                </li>
              ))}
            </ul>
            {selectedCampaign.prospectus_url && (
              <a href={selectedCampaign.prospectus_url} target="_blank" rel="noreferrer" className="block text-center py-2 rounded-lg border border-blue-200 text-blue-700 font-semibold hover:bg-blue-50">
                Download Official Prospectus
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-5 text-xs min-w-0">
          {/* Responsive Step Header */}
          <div className="sm:hidden flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="font-bold text-slate-900">{APPLY_STEPS[step]}</span>
            <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
              Step {step + 1} of {APPLY_STEPS.length}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-100">
            {APPLY_STEPS.map((sLabel, idx) => (
              <button
                key={sLabel}
                type="button"
                disabled={idx > step || step === 6}
                onClick={() => idx < step && setStep(idx)}
                className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  step === idx
                    ? 'bg-blue-600 text-white'
                    : idx < step
                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : 'bg-slate-50 text-slate-400 cursor-default'
                }`}
              >
                {sLabel}
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Student Full Name *</label>
                <input required placeholder="Enter student full name" value={form.studentFullName} onChange={(e) => updateField('studentFullName', e.target.value)} className={inputCls('studentFullName')} />
                {fieldErrors.studentFullName && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.studentFullName}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Date of Birth *</label>
                <input required type="date" value={form.dateOfBirth} onChange={(e) => updateField('dateOfBirth', e.target.value)} className={inputCls('dateOfBirth')} />
                {fieldErrors.dateOfBirth && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.dateOfBirth}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Gender *</label>
                <select value={form.gender} onChange={(e) => updateField('gender', e.target.value)} className={inputCls('gender')}>
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                {fieldErrors.gender && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.gender}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Student Mobile Number *</label>
                <input required placeholder="10-digit mobile number" value={form.applicantPhone} onChange={(e) => updateField('applicantPhone', e.target.value)} className={inputCls('applicantPhone')} />
                {fieldErrors.applicantPhone && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.applicantPhone}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Email Address</label>
                <input type="email" placeholder="student@example.com (optional)" value={form.applicantEmail} onChange={(e) => updateField('applicantEmail', e.target.value)} className={inputCls('applicantEmail')} />
                {fieldErrors.applicantEmail && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.applicantEmail}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Full Residential Address *</label>
                <input required placeholder="House No, Street, City, PIN Code" value={form.permanentAddress} onChange={(e) => updateField('permanentAddress', e.target.value)} className={inputCls('permanentAddress')} />
                {fieldErrors.permanentAddress && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.permanentAddress}</p>}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Father / Guardian Name *</label>
                <input required placeholder="Enter father or guardian name" value={form.fatherName} onChange={(e) => updateField('fatherName', e.target.value)} className={inputCls('fatherName')} />
                {fieldErrors.fatherName && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.fatherName}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Father / Guardian Mobile *</label>
                <input required placeholder="10-digit mobile number" value={form.fatherPhone} onChange={(e) => updateField('fatherPhone', e.target.value)} className={inputCls('fatherPhone')} />
                {fieldErrors.fatherPhone && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.fatherPhone}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Mother Name</label>
                <input placeholder="Enter mother name (optional)" value={form.motherName} onChange={(e) => updateField('motherName', e.target.value)} className={inputCls('motherName')} />
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Parent Email Address</label>
                <input type="email" placeholder="parent@example.com (optional)" value={form.parentEmail} onChange={(e) => updateField('parentEmail', e.target.value)} className={inputCls('parentEmail')} />
                {fieldErrors.parentEmail && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.parentEmail}</p>}
              </div>
              <div className="sm:col-span-2 min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Parent Occupation</label>
                <input placeholder="e.g., Teacher, Business, Government Service" value={form.parentOccupation} onChange={(e) => updateField('parentOccupation', e.target.value)} className={inputCls('parentOccupation')} />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Previous School Name *</label>
                <input required placeholder="Enter last attended school name" value={form.previousSchool} onChange={(e) => updateField('previousSchool', e.target.value)} className={inputCls('previousSchool')} />
                {fieldErrors.previousSchool && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.previousSchool}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Previous Examination Board</label>
                <input placeholder="SSC State Board / CBSE / ICSE" value={form.previousBoard} onChange={(e) => updateField('previousBoard', e.target.value)} className={inputCls('previousBoard')} />
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">SSC / 10th GPA or Marks *</label>
                <input required placeholder="e.g., 9.8 GPA or 545/600" value={form.tenthGpaOrMarks} onChange={(e) => updateField('tenthGpaOrMarks', e.target.value)} className={inputCls('tenthGpaOrMarks')} />
                {fieldErrors.tenthGpaOrMarks && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.tenthGpaOrMarks}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Percentage (%)</label>
                <input type="number" min="0" max="100" step="0.1" placeholder="0 – 100 (optional)" value={form.previousPercentage} onChange={(e) => updateField('previousPercentage', e.target.value)} className={inputCls('previousPercentage')} />
                {fieldErrors.previousPercentage && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.previousPercentage}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Year of Passing</label>
                <input type="number" placeholder="2026" value={form.previousPassingYear} onChange={(e) => updateField('previousPassingYear', e.target.value)} className={inputCls('previousPassingYear')} />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">First Preference Branch *</label>
                <select value={form.preferredBranchId} onChange={(e) => updateField('preferredBranchId', e.target.value)} className={inputCls('preferredBranchId')}>
                  <option value="">Select Stream / Branch</option>
                  {branchConfigs.map((b) => (
                    <option key={b.branch_id} value={b.branch_id}>{b.branch_code} — {b.branch_name}</option>
                  ))}
                </select>
                {fieldErrors.preferredBranchId && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.preferredBranchId}</p>}
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Second Preference (Optional)</label>
                <select value={form.secondPreferenceBranchId} onChange={(e) => updateField('secondPreferenceBranchId', e.target.value)} className={inputCls('secondPreferenceBranchId')}>
                  <option value="">None</option>
                  {branchConfigs
                    .filter((b) => String(b.branch_id) !== String(form.preferredBranchId))
                    .map((b) => (
                      <option key={b.branch_id} value={b.branch_id}>{b.branch_code} — {b.branch_name}</option>
                    ))}
                </select>
              </div>
              <div className="min-w-0">
                <label className="font-semibold text-slate-700 block mb-1">Study Year Level</label>
                <select value={form.targetYearId} onChange={(e) => updateField('targetYearId', Number(e.target.value))} className={inputCls('targetYearId')}>
                  <option value={1}>1st Year Intermediate</option>
                  <option value={2}>2nd Year Intermediate</option>
                </select>
              </div>
              {(selectedCampaign.formFields || []).map((ff) => (
                <div key={ff.id} className="min-w-0">
                  <label className="font-semibold text-slate-700 block mb-1">{ff.field_name} {ff.is_required ? '*' : ''}</label>
                  <input
                    placeholder={`Enter ${ff.field_name}`}
                    value={form.customFieldValues[ff.field_key] || ''}
                    onChange={(e) => setForm({ ...form, customFieldValues: { ...form.customFieldValues, [ff.field_key]: e.target.value } })}
                    className={inputCls(`cf_${ff.field_key}`)}
                  />
                </div>
              ))}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Upload Required Documents (PDF / JPG / PNG, max 5MB)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(selectedCampaign.documentRequirements || []).map((reqDoc) => {
                  const uploaded = form.documents.find((d) => d.documentType === reqDoc.document_key);
                  const errKey = `doc_${reqDoc.document_key}`;
                  return (
                    <div key={reqDoc.id} className={`p-4 rounded-xl border space-y-2 ${fieldErrors[errKey] ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'}`}>
                      <div className="flex justify-between font-bold text-slate-900">
                        <span>{reqDoc.document_name} {reqDoc.is_required ? '*' : ''}</span>
                        {uploaded && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </div>
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => handleFileAttach(reqDoc.document_key, reqDoc.id, e.target.files?.[0])} className="w-full text-xs" />
                      {uploaded && (
                        <div className="flex items-center justify-between text-[11px] bg-emerald-50 text-emerald-800 px-2.5 py-1.5 rounded">
                          <span className="truncate">{uploaded.originalFilename} ({Math.round(uploaded.fileSizeBytes / 1024)} KB)</span>
                          <button type="button" onClick={() => setForm({ ...form, documents: form.documents.filter((d) => d.documentType !== reqDoc.document_key) })} className="text-rose-600 shrink-0 ml-2">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      {fieldErrors[errKey] && <p className="text-[11px] text-rose-600">{fieldErrors[errKey]}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Review Your Online Application Before Submission</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-slate-50 border border-slate-200/80 p-4 rounded-xl">
                <div><span className="text-slate-500 block">Student</span><strong className="text-slate-900">{form.studentFullName || '—'}</strong></div>
                <div><span className="text-slate-500 block">Mobile / DOB</span><strong className="text-slate-900">{form.applicantPhone || '—'}{form.dateOfBirth ? ` · ${form.dateOfBirth}` : ''}</strong></div>
                <div><span className="text-slate-500 block">Parent / Guardian</span><strong className="text-slate-900">{form.fatherName || '—'}{form.fatherPhone ? ` (${form.fatherPhone})` : ''}</strong></div>
                <div><span className="text-slate-500 block">Previous School &amp; Score</span><strong className="text-slate-900">{form.previousSchool || '—'}{form.tenthGpaOrMarks ? ` (${form.tenthGpaOrMarks})` : ''}</strong></div>
                <div>
                  <span className="text-slate-500 block">Preferred Stream</span>
                  <strong className="text-slate-900">
                    {selectedFirstBranch ? `${selectedFirstBranch.branch_code} — ${selectedFirstBranch.branch_name}` : '—'}
                    {selectedSecondBranch ? ` (2nd: ${selectedSecondBranch.branch_code})` : ''}
                  </strong>
                </div>
                <div><span className="text-slate-500 block">Documents Attached</span><strong className="text-slate-900">{form.documents.length} {form.documents.length === 1 ? 'file' : 'files'}</strong></div>
              </div>
            </div>
          )}

          {step === 6 && submittedApp && (
            <div className="py-6 text-center space-y-3">
              <ShieldCheck className="w-12 h-12 text-emerald-600 mx-auto" />
              <h3 className="text-xl font-bold text-slate-900">Application Submitted Successfully</h3>
              <p className="text-slate-600">Your Unique Application Tracking Number is:</p>
              <p className="text-2xl font-mono font-bold text-blue-700">{submittedApp.application_number}</p>
              <div className="pt-2">
                <Link to="/admissions/track" className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-block">
                  Track Status Live →
                </Link>
              </div>
            </div>
          )}

          {step < 6 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                disabled={step === 0 || submitting}
                onClick={() => {
                  setError('');
                  setFieldErrors({});
                  setStep((s) => Math.max(0, s - 1));
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5 font-semibold text-slate-700"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              {step < 5 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5"
                >
                  Continue <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleFinalSubmit}
                  className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs disabled:opacity-60 inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submitting ? 'Submitting Application...' : 'Submit Official Application'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PublicAdmissionsPortalPage;
