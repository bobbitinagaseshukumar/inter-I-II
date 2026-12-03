import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Calendar,
  MapPin,
  Phone,
  Mail,
  CheckCircle2,
  Upload,
  FileText,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Search,
  Trash2,
} from 'lucide-react';
import apiClient from '../../api/client';

const APPLY_STEPS = [
  '1. Student Details',
  '2. Parent Details',
  '3. Academic Details',
  '4. Branch Preference',
  '5. Document Upload',
  '6. Review',
  '7. Confirmation',
];

export const PublicAdmissionsPortalPage = ({ mode = 'portal' }) => {
  const [loading, setLoading] = useState(true);
  const [publicData, setPublicData] = useState({ active: false, college: {}, campaigns: [] });
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [applyMode, setApplyMode] = useState(mode === 'apply');
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedApp, setSubmittedApp] = useState(null);

  // Tracking State
  const [trackForm, setTrackForm] = useState({ applicationNumber: '', contact: '', otp: '' });
  const [otpSent, setOtpSent] = useState(false);
  const [trackingResult, setTrackingResult] = useState(null);

  const [form, setForm] = useState({
    studentFullName: '',
    dateOfBirth: '',
    gender: 'Male',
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
        const preferred = campaigns.find((c) => Array.isArray(c.branchConfigurations) && c.branchConfigurations.length > 0) || campaigns[0] || null;
        if (preferred) {
          setSelectedCampaign(preferred);
          const firstBr = preferred.branchConfigurations?.[0]?.branch_id || '';
          setForm((f) => ({ ...f, preferredBranchId: firstBr }));
        }
      } catch (err) {
        setError(err?.message || 'Unable to load public admissions portal');
      } finally {
        setLoading(false);
      }
    })();
  }, [mode]);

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
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const handleFinalSubmit = async () => {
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
      setError(err?.message || 'Application submission failed. Please verify all required fields and documents.');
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

  if (mode === 'track') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Track Admission Application Status</h1>
              <p className="text-xs text-slate-500 mt-1">Verify with your Application Number and registered Mobile or Email OTP.</p>
            </div>
            <Link to="/admissions" className="text-xs font-semibold text-blue-600 hover:underline">← Back to Admissions</Link>
          </div>
          {error && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{error}</div>}
          {!trackingResult ? (
            <form onSubmit={otpSent ? handleVerifyOtp : handleRequestOtp} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Application Number *</label>
                  <input required value={trackForm.applicationNumber} onChange={(e) => setTrackForm({ ...trackForm, applicationNumber: e.target.value })} placeholder="APP-2026..." className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Registered Mobile or Email *</label>
                  <input required value={trackForm.contact} onChange={(e) => setTrackForm({ ...trackForm, contact: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                </div>
              </div>
              {otpSent && (
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Enter 6-Digit Verification OTP *</label>
                  <input required value={trackForm.otp} onChange={(e) => setTrackForm({ ...trackForm, otp: e.target.value })} className="w-48 px-3 py-2 rounded-lg border border-slate-200 font-mono" />
                </div>
              )}
              <button type="submit" className="px-5 py-2.5 rounded-lg bg-blue-600 text-white font-semibold">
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
    return <div className="max-w-5xl mx-auto px-4 py-12 text-center text-xs text-slate-500">Loading public admission portal...</div>;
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

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Dynamic College-Branded Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-blue-900 text-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-200 uppercase">
              <GraduationCap className="w-4 h-4" /> {college.college_name || 'College Admissions'} · {selectedCampaign.academic_year_name}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold">{selectedCampaign.title}</h1>
            <p className="text-xs sm:text-sm text-blue-100 max-w-2xl">{selectedCampaign.description || selectedCampaign.instructions}</p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-blue-100">
              <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {String(selectedCampaign.start_date).slice(0, 10)} → {String(selectedCampaign.end_date).slice(0, 10)}</span>
              {selectedCampaign.contact_phone && <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {selectedCampaign.contact_phone}</span>}
              {selectedCampaign.contact_email && <span className="inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {selectedCampaign.contact_email}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/admissions/track" className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold">
              Track Application
            </Link>
            {!applyMode && (
              <button
                type="button"
                onClick={() => setApplyMode(true)}
                className="px-5 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold shadow-xs"
              >
                Apply Online Now →
              </button>
            )}
          </div>
        </div>
      </div>

      {!applyMode ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">Available Streams / Branches</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(selectedCampaign.branchConfigurations || []).map((bc) => (
                <div key={bc.id} className="p-4 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">{bc.branch_code} — {bc.branch_name}</span>
                    {bc.remaining_seats !== null && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                        {bc.remaining_seats} seats open
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500">{bc.branch_description || bc.instructions || 'Intermediate academic stream.'}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">Required Documents Checklist</h2>
            <ul className="space-y-2">
              {(selectedCampaign.documentRequirements || []).map((d) => (
                <li key={d.id} className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <span className="font-semibold text-slate-700">{d.document_name}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${d.is_required ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>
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
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5 text-xs">
          {/* Multi-step Progress */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-100">
            {APPLY_STEPS.map((sLabel, idx) => (
              <div
                key={sLabel}
                className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap ${
                  step === idx ? 'bg-blue-600 text-white' : idx < step ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500'
                }`}
              >
                {sLabel}
              </div>
            ))}
          </div>

          {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">{error}</div>}

          {step === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div><label className="font-semibold block mb-1">Student Full Name *</label><input required value={form.studentFullName} onChange={(e) => setForm({ ...form, studentFullName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Date of Birth *</label><input required type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Gender</label><select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"><option>Male</option><option>Female</option><option>Other</option></select></div>
              <div><label className="font-semibold block mb-1">Student Mobile *</label><input required value={form.applicantPhone} onChange={(e) => setForm({ ...form, applicantPhone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Email Address</label><input type="email" value={form.applicantEmail} onChange={(e) => setForm({ ...form, applicantEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Full Residential Address *</label><input required value={form.permanentAddress} onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div><label className="font-semibold block mb-1">Father Name *</label><input required value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Father Mobile *</label><input required value={form.fatherPhone} onChange={(e) => setForm({ ...form, fatherPhone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Mother Name</label><input value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Parent Email</label><input type="email" value={form.parentEmail} onChange={(e) => setForm({ ...form, parentEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Parent Occupation</label><input value={form.parentOccupation} onChange={(e) => setForm({ ...form, parentOccupation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div><label className="font-semibold block mb-1">Previous School Name *</label><input required value={form.previousSchool} onChange={(e) => setForm({ ...form, previousSchool: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Previous Board</label><input value={form.previousBoard} onChange={(e) => setForm({ ...form, previousBoard: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">SSC / 10th GPA or Marks *</label><input required value={form.tenthGpaOrMarks} onChange={(e) => setForm({ ...form, tenthGpaOrMarks: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Percentage (%)</label><input type="number" step="0.1" value={form.previousPercentage} onChange={(e) => setForm({ ...form, previousPercentage: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Passing Year</label><input type="number" value={form.previousPassingYear} onChange={(e) => setForm({ ...form, previousPassingYear: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
          )}

          {step === 3 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="font-semibold block mb-1">First Preference Branch *</label>
                <select value={form.preferredBranchId} onChange={(e) => setForm({ ...form, preferredBranchId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  {(selectedCampaign.branchConfigurations || []).map((b) => (
                    <option key={b.branch_id} value={b.branch_id}>{b.branch_code} — {b.branch_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Second Preference (Optional)</label>
                <select value={form.secondPreferenceBranchId} onChange={(e) => setForm({ ...form, secondPreferenceBranchId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="">None</option>
                  {(selectedCampaign.branchConfigurations || []).map((b) => (
                    <option key={b.branch_id} value={b.branch_id}>{b.branch_code} — {b.branch_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Study Year Level</label>
                <select value={form.targetYearId} onChange={(e) => setForm({ ...form, targetYearId: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value={1}>1st Year</option>
                  <option value={2}>2nd Year</option>
                </select>
              </div>
              {(selectedCampaign.formFields || []).map((ff) => (
                <div key={ff.id}>
                  <label className="font-semibold block mb-1">{ff.field_name} {ff.is_required ? '*' : ''}</label>
                  <input
                    value={form.customFieldValues[ff.field_key] || ''}
                    onChange={(e) => setForm({ ...form, customFieldValues: { ...form.customFieldValues, [ff.field_key]: e.target.value } })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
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
                  return (
                    <div key={reqDoc.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                      <div className="flex justify-between font-bold text-slate-900">
                        <span>{reqDoc.document_name} {reqDoc.is_required ? '*' : ''}</span>
                        {uploaded && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                      </div>
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => handleFileAttach(reqDoc.document_key, reqDoc.id, e.target.files?.[0])} className="w-full text-xs" />
                      {uploaded && (
                        <div className="flex items-center justify-between text-[11px] bg-emerald-50 text-emerald-800 px-2.5 py-1.5 rounded">
                          <span>{uploaded.originalFilename} ({Math.round(uploaded.fileSizeBytes / 1024)} KB)</span>
                          <button type="button" onClick={() => setForm({ ...form, documents: form.documents.filter((d) => d.documentType !== reqDoc.document_key) })} className="text-rose-600">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Review Your Online Application Before Submission</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl">
                <div><span className="text-slate-400 block">Student</span><strong>{form.studentFullName}</strong></div>
                <div><span className="text-slate-400 block">Mobile / DOB</span><strong>{form.applicantPhone} · {form.dateOfBirth}</strong></div>
                <div><span className="text-slate-400 block">Parent</span><strong>{form.fatherName} ({form.fatherPhone})</strong></div>
                <div><span className="text-slate-400 block">Previous School</span><strong>{form.previousSchool} ({form.tenthGpaOrMarks})</strong></div>
                <div><span className="text-slate-400 block">Documents Attached</span><strong>{form.documents.length} files</strong></div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinalSubmit}
                className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs"
              >
                {submitting ? 'Submitting Application...' : 'Submit Official Application'}
              </button>
            </div>
          )}

          {step === 6 && submittedApp && (
            <div className="py-6 text-center space-y-3">
              <ShieldCheck className="w-12 h-12 text-emerald-600 mx-auto" />
              <h3 className="text-xl font-bold text-slate-900">Application Submitted Successfully</h3>
              <p className="text-slate-600">Your Unique Application Tracking Number is:</p>
              <p className="text-2xl font-mono font-bold text-blue-700">{submittedApp.application_number}</p>
              <div className="pt-2">
                <Link to="/admissions/track" className="px-5 py-2 rounded-lg bg-blue-600 text-white font-semibold inline-block">
                  Track Status Live →
                </Link>
              </div>
            </div>
          )}

          {step < 6 && (
            <div className="flex justify-between pt-4 border-t border-slate-100">
              <button type="button" disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="px-4 py-2 rounded-lg border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              {step < 5 && (
                <button type="button" onClick={() => setStep((s) => s + 1)} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1">
                  Continue <ArrowRight className="w-3.5 h-3.5" />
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
