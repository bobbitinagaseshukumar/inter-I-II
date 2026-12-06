import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Paperclip, PhoneCall, Send } from 'lucide-react';
import apiClient from '../../api/client';
import { getAnalyticsAttribution, trackAnalyticsEvent } from '../../services/analytics/publicTracker';

function useFormAnalytics(formKey, sourcePage, isPreview) {
  const startedRef = useRef(false);
  useEffect(() => {
    if (isPreview) return;
    trackAnalyticsEvent({
      event_type: 'form_view',
      route_path: sourcePage,
      source_record_id: formKey,
      telemetry_data: { form_key: formKey },
      dedupeKey: `fv:${formKey}:${sourcePage}`,
    });
  }, [formKey, sourcePage, isPreview]);

  const markStart = () => {
    if (isPreview || startedRef.current) return;
    startedRef.current = true;
    trackAnalyticsEvent({
      event_type: 'form_start',
      route_path: sourcePage,
      source_record_id: formKey,
      telemetry_data: { form_key: formKey },
      dedupeKey: `fs:${formKey}:${sourcePage}`,
    });
  };

  const markSubmit = () => {
    if (isPreview) return;
    trackAnalyticsEvent({
      event_type: 'form_submit',
      route_path: sourcePage,
      source_record_id: formKey,
      telemetry_data: { form_key: formKey },
    });
  };

  const markValidationError = () => {
    if (isPreview) return;
    trackAnalyticsEvent({
      event_type: 'form_validation_error',
      route_path: sourcePage,
      source_record_id: formKey,
      telemetry_data: { form_key: formKey },
    });
  };

  return { markStart, markSubmit, markValidationError };
}

async function readFileAsBase64Payload(file, maxMb = 5) {
  if (!file) return null;
  if (file.size > maxMb * 1024 * 1024) {
    throw new Error(`Attachment exceeds ${maxMb} MB maximum limit.`);
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file'));
    reader.readAsDataURL(file);
  });
  return {
    original_filename: file.name,
    mime_type: file.type || 'application/octet-stream',
    data_base64: dataUrl,
  };
}

const ConfirmationCard = ({ receipt, onReset, isVisit = false }) => (
  <div className="p-6 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-2.5">
    <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
    <h3 className="text-base font-bold text-emerald-900">
      {isVisit ? 'Campus Visit Request Received (Pending Review)' : 'Enquiry Submitted Successfully'}
    </h3>
    <p className="text-xs text-emerald-800">
      Reference Number:{' '}
      <span className="font-mono font-bold px-2 py-0.5 bg-white rounded border border-emerald-200">
        {receipt.reference_number}
      </span>
    </p>
    <p className="text-[11px] text-emerald-700 max-w-md mx-auto">
      {isVisit
        ? 'Your requested date & time slot have been queued for staff confirmation. Please await email/phone confirmation before arriving.'
        : 'Please save your reference number. Authorized staff have been notified to review your submission.'}
    </p>
    <button
      type="button"
      onClick={onReset}
      className="mt-2 px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
    >
      Submit Another Request
    </button>
  </div>
);

export const usePublicEnquiryConfig = () => {
  const [config, setConfig] = useState(null);
  useEffect(() => {
    apiClient
      .get('/public/enquiries/config')
      .then((res) => setConfig(res?.data || null))
      .catch(() => {});
  }, []);
  return config;
};

export const ContactMessageForm = ({ sourcePage = '/contact', buttonLabel = 'Submit Enquiry', defaultCategory = 'general', isPreview = false }) => {
  const config = usePublicEnquiryConfig();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    enquiry_type: defaultCategory,
    subject: '',
    message: '',
    consent: false,
    website_hp: '',
  });
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const { markStart, markSubmit, markValidationError } = useFormAnalytics('contact_form', sourcePage, isPreview);

  const categories = config?.categories || [
    { category_key: 'general', name: 'General Enquiry' },
    { category_key: 'academic', name: 'Academic Program Enquiry' },
    { category_key: 'admission', name: 'Admission Enquiry' },
    { category_key: 'fee', name: 'Fee & Scholarship Enquiry' },
    { category_key: 'facilities', name: 'College Facilities' },
    { category_key: 'parent', name: 'Parent Enquiry' },
    { category_key: 'other', name: 'Other Enquiry' },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isPreview) return;
    setSubmitting(true);
    setError('');
    try {
      const attachment = await readFileAsBase64Payload(attachmentFile, config?.settings?.maxAttachmentMb || 5);
      const res = await apiClient.post('/public/enquiries/submit', {
        ...form,
        source_page: sourcePage,
        source_module: 'website_contact',
        form_key: 'contact_form',
        attachment,
        _attribution: getAnalyticsAttribution(),
      });
      markSubmit();
      setReceipt(res?.data);
      setAttachmentFile(null);
      setForm({ full_name: '', email: '', phone: '', enquiry_type: defaultCategory, subject: '', message: '', consent: false, website_hp: '' });
    } catch (err) {
      markValidationError();
      setError(err?.response?.data?.message || err?.message || 'Unable to submit enquiry. Please verify fields and retry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) return <ConfirmationCard receipt={receipt} onReset={() => setReceipt(null)} />;

  return (
    <form onSubmit={handleSubmit} onFocus={markStart} className="space-y-4">
      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}
      <input type="text" tabIndex={-1} autoComplete="off" value={form.website_hp} onChange={(e) => setForm({ ...form, website_hp: e.target.value })} className="hidden" aria-hidden="true" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Full Name *</label>
          <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Email Address *</label>
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Mobile Number *</label>
          <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Enquiry Category *</label>
          <select value={form.enquiry_type} onChange={(e) => setForm({ ...form, enquiry_type: e.target.value })} className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white">
            {categories.map((c) => (
              <option key={c.category_key} value={c.category_key}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="text-xs font-semibold text-slate-700 block mb-1">Subject *</label>
        <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300" />
      </div>
      <div>
        <label className="text-xs font-semibold text-slate-700 block mb-1">Message *</label>
        <textarea rows={4} required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300" />
      </div>
      {config?.settings?.enableAttachments !== false && (
        <div>
          <label className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 mb-1">
            <Paperclip className="w-3.5 h-3.5 text-slate-500" /> Optional Attachment (PDF, JPG, PNG, DOCX up to {config?.settings?.maxAttachmentMb || 5}MB)
          </label>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
            onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-slate-600"
          />
        </div>
      )}
      <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
        <input type="checkbox" required checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} className="mt-0.5" />
        <span>I consent to the college storing my enquiry and contacting me regarding this request.</span>
      </label>
      <button
        type="submit"
        disabled={submitting || isPreview}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
      >
        <Send className="w-4 h-4" /> {submitting ? 'Submitting...' : buttonLabel}
      </button>
    </form>
  );
};

export const AdmissionEnquiryForm = ({ sourcePage = '/contact', buttonLabel = 'Submit Admission Enquiry', isPreview = false }) => {
  const config = usePublicEnquiryConfig();
  const branches = config?.branches || [];
  const years = config?.academicYears || [];
  const [form, setForm] = useState({
    full_name: '',
    parent_guardian_name: '',
    email: '',
    phone: '',
    branch_interested: '',
    academic_year_interested: '',
    current_qualification: '',
    preferred_contact_method: 'phone',
    message: '',
    consent: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const { markStart, markSubmit, markValidationError } = useFormAnalytics('admission_enquiry', sourcePage, isPreview);

  useEffect(() => {
    if (!form.branch_interested && branches[0]) {
      setForm((p) => ({ ...p, branch_interested: branches[0].code || branches[0].name }));
    }
    if (!form.academic_year_interested && years[0]) {
      setForm((p) => ({ ...p, academic_year_interested: years[0].name }));
    }
  }, [branches, years, form.branch_interested, form.academic_year_interested]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isPreview) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await apiClient.post('/public/enquiries/submit', {
        ...form,
        enquiry_type: 'admission',
        subject: `Admission Enquiry — ${form.branch_interested || 'Intermediate'} (${form.academic_year_interested || 'Upcoming'})`,
        source_page: sourcePage,
        source_module: 'admissions_lead',
        form_key: 'admission_enquiry',
        _attribution: getAnalyticsAttribution(),
      });
      markSubmit();
      setReceipt(res?.data);
    } catch (err) {
      markValidationError();
      setError(err?.response?.data?.message || err?.message || 'Unable to submit admission enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) return <ConfirmationCard receipt={receipt} onReset={() => setReceipt(null)} />;

  return (
    <form onSubmit={handleSubmit} onFocus={markStart} className="space-y-4">
      <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-[11px] text-blue-900">
        Admission enquiry requests counseling & program information. It does not automatically submit a formal Admission Application.
      </div>
      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Applicant Name *</label>
          <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Parent / Guardian Name *</label>
          <input required value={form.parent_guardian_name} onChange={(e) => setForm({ ...form, parent_guardian_name: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Email *</label>
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Mobile Number *</label>
          <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Interested Program *</label>
          <select value={form.branch_interested} onChange={(e) => setForm({ ...form, branch_interested: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
            {(branches.length ? branches : [{ code: 'MPC', name: 'MPC' }]).map((b) => (
              <option key={b.code} value={b.code}>{b.display_name || b.name} ({b.code})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Academic Year *</label>
          <select value={form.academic_year_interested} onChange={(e) => setForm({ ...form, academic_year_interested: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
            {(years.length ? years : [{ name: '2026-2027' }]).map((y) => (
              <option key={y.name} value={y.name}>{y.name}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Current Qualification / Class</label>
          <input placeholder="e.g. 10th / SSC Appearing" value={form.current_qualification} onChange={(e) => setForm({ ...form, current_qualification: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Preferred Contact Method</label>
          <select value={form.preferred_contact_method} onChange={(e) => setForm({ ...form, preferred_contact_method: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
            <option value="phone">Phone Call</option>
            <option value="email">Email</option>
            <option value="whatsapp">WhatsApp / SMS</option>
          </select>
        </div>
      </div>
      <textarea rows={3} required placeholder="Questions regarding eligibility, stream subjects, scholarships or counseling..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
      <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
        <input type="checkbox" required checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} className="mt-0.5" />
        <span>I consent to receiving admissions counseling information from the college.</span>
      </label>
      <button type="submit" disabled={submitting || isPreview} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold disabled:opacity-60">
        <Send className="w-4 h-4" /> {submitting ? 'Submitting...' : buttonLabel}
      </button>
    </form>
  );
};

export const CampusVisitRequestForm = ({ sourcePage = '/contact', buttonLabel = 'Request Campus Visit', isPreview = false }) => {
  const config = usePublicEnquiryConfig();
  const slots = config?.settings?.visitTimeSlots || ['09:30 AM - 11:00 AM', '11:30 AM - 01:00 PM', '02:30 PM - 04:30 PM'];
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    visitor_type: 'Prospective Student & Parent',
    preferred_visit_date: '',
    preferred_time_range: slots[0],
    visitor_count: 2,
    subject: 'Campus Laboratories & Admissions Tour',
    message: '',
    consent: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isPreview) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await apiClient.post('/public/enquiries/submit', {
        ...form,
        enquiry_type: 'visit',
        source_page: sourcePage,
        source_module: 'campus_visit',
        form_key: 'campus_visit',
      });
      setReceipt(res?.data);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to submit campus visit request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) return <ConfirmationCard receipt={receipt} isVisit onReset={() => setReceipt(null)} />;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="font-semibold text-slate-700 block mb-1">Visitor Full Name *</label>
          <input required placeholder="Enter full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="font-semibold text-slate-700 block mb-1">Visitor Role</label>
          <select value={form.visitor_type} onChange={(e) => setForm({ ...form, visitor_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
            <option>Prospective Student &amp; Parent</option>
            <option>Parent / Guardian</option>
            <option>Student</option>
            <option>School Counselor / Alumni</option>
          </select>
        </div>
        <div>
          <label className="font-semibold text-slate-700 block mb-1">Email Address *</label>
          <input type="email" required placeholder="parent@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="font-semibold text-slate-700 block mb-1">Mobile Number *</label>
          <input required placeholder="10-digit mobile number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="font-semibold text-slate-700 block mb-1">Preferred Visit Date *</label>
          <input type="date" required value={form.preferred_visit_date} onChange={(e) => setForm({ ...form, preferred_visit_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="font-semibold text-slate-700 block mb-1">Preferred Time Slot</label>
          <select value={form.preferred_time_range} onChange={(e) => setForm({ ...form, preferred_time_range: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
            {slots.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="font-semibold text-slate-700 block mb-1">Number of Visitors</label>
          <input type="number" min={1} max={10} placeholder="2" value={form.visitor_count} onChange={(e) => setForm({ ...form, visitor_count: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="font-semibold text-slate-700 block mb-1">Purpose of Visit *</label>
          <input required placeholder="Campus Laboratories & Admissions Tour" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
        </div>
      </div>
      <div className="text-xs">
        <label className="font-semibold text-slate-700 block mb-1">Additional Notes or Stream Interests</label>
        <textarea rows={2} placeholder="Mention preferred stream (MPC, BiPC, MA) or specific questions..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
      </div>
      <button type="submit" disabled={submitting || isPreview} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold disabled:opacity-60">
        <Send className="w-4 h-4" /> {submitting ? 'Submitting...' : buttonLabel}
      </button>
    </form>
  );
};

export const CallbackRequestForm = ({ sourcePage = '/', buttonLabel = 'Request Callback', isPreview = false }) => {
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    preferred_callback_time: 'Morning (09:30 AM - 12:30 PM)',
    enquiry_type: 'admission',
    message: '',
    consent: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isPreview) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await apiClient.post('/public/enquiries/submit', {
        ...form,
        enquiry_type: 'callback',
        subject: `Callback Request (${form.preferred_callback_time})`,
        source_page: sourcePage,
        source_module: 'callback_widget',
        form_key: 'callback_request',
      });
      setReceipt(res?.data);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to submit callback request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) return <ConfirmationCard receipt={receipt} onReset={() => setReceipt(null)} />;

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {error && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input required placeholder="Your Name *" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
        <input required placeholder="Mobile Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
        <select value={form.preferred_callback_time} onChange={(e) => setForm({ ...form, preferred_callback_time: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
          <option>Morning (09:30 AM - 12:30 PM)</option>
          <option>Afternoon (12:30 PM - 03:30 PM)</option>
          <option>Evening (03:30 PM - 05:30 PM)</option>
        </select>
        <input placeholder="Topic (e.g. Admissions / Fee)" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
      </div>
      <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
        <input type="checkbox" required checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} className="mt-0.5" />
        <span>I request an authorized college advisor to call me back at this number.</span>
      </label>
      <button type="submit" disabled={submitting || isPreview} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-60">
        <PhoneCall className="w-3.5 h-3.5" /> {submitting ? 'Submitting...' : buttonLabel}
      </button>
    </form>
  );
};

export const DynamicCustomEnquiryForm = ({ formDef, sourcePage = '/', isPreview = false }) => {
  const rawFields = Array.isArray(formDef?.schema_json)
    ? formDef.schema_json
    : Array.isArray(formDef?.schema_json?.fields)
    ? formDef.schema_json.fields
    : [];
  const fields = rawFields.filter((f) => f && f.isVisible !== false);
  const [values, setValues] = useState({});
  const [attachment, setAttachment] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isPreview) return;
    setSubmitting(true);
    setError('');
    try {
      const fullName =
        values.full_name ||
        values.name ||
        Object.entries(values).find(([k]) => /name/i.test(k))?.[1] ||
        'Website Visitor';
      const email =
        values.email ||
        Object.entries(values).find(([k]) => /email/i.test(k))?.[1] ||
        '';
      const phone =
        values.phone ||
        Object.entries(values).find(([k]) => /phone|mobile/i.test(k))?.[1] ||
        '';
      const res = await apiClient.post('/public/enquiries/submit', {
        full_name: fullName,
        email,
        phone,
        subject: formDef.form_name || 'Custom Form Enquiry',
        message: values.message || `Submitted via ${formDef.form_name}`,
        enquiry_type: 'custom',
        source_page: sourcePage,
        source_module: 'custom_form_builder',
        form_key: formDef.form_key,
        custom_fields_json: values,
        attachment: attachment || undefined,
        consent: values.consent !== false,
      });
      setReceipt(res?.data);
      setValues({});
      setAttachment(null);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to submit form.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) return <ConfirmationCard receipt={receipt} onReset={() => setReceipt(null)} />;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {formDef?.description && <p className="text-xs text-slate-600">{formDef.description}</p>}
      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}
      <div className="space-y-3">
        {fields.map((f, idx) => {
          const val = values[f.key] ?? '';
          const setVal = (v) => setValues((prev) => ({ ...prev, [f.key]: v }));
          const type = String(f.type || 'text').toLowerCase();

          if (type === 'consent') {
            return (
              <label key={`${f.key}-${idx}`} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" required={Boolean(f.required)} checked={Boolean(values[f.key])} onChange={(e) => setVal(e.target.checked)} className="mt-0.5" />
                <span>{f.label}{f.required ? ' *' : ''}</span>
              </label>
            );
          }

          return (
            <div key={`${f.key}-${idx}`} className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                {f.label}{f.required ? ' *' : ''}
              </label>
              {type === 'textarea' ? (
                <textarea rows={3} required={Boolean(f.required)} placeholder={f.placeholder || ''} value={val} onChange={(e) => setVal(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
              ) : type === 'select' ? (
                <select required={Boolean(f.required)} value={val} onChange={(e) => setVal(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
                  <option value="">Select...</option>
                  {(f.options || []).map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              ) : type === 'radio' ? (
                <div className="flex flex-wrap gap-3">
                  {(f.options || []).map((opt) => (
                    <label key={opt} className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                      <input type="radio" name={f.key} required={Boolean(f.required)} checked={val === opt} onChange={() => setVal(opt)} />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : type === 'checkbox' ? (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" required={Boolean(f.required)} checked={Boolean(val)} onChange={(e) => setVal(e.target.checked)} />
                  <span>{f.placeholder || 'Yes'}</span>
                </label>
              ) : type === 'file' ? (
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={async (e) => {
                    try {
                      const att = await readFileAsBase64Payload(e.target.files?.[0], 5);
                      if (att) {
                        setAttachment(att);
                        setVal(att.original_filename);
                      }
                    } catch (err) {
                      setError(err.message);
                    }
                  }}
                  className="text-xs text-slate-600"
                />
              ) : (
                <input
                  type={type === 'phone' ? 'tel' : type}
                  required={Boolean(f.required)}
                  placeholder={f.placeholder || ''}
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                />
              )}
            </div>
          );
        })}
      </div>
      <button type="submit" disabled={submitting || isPreview} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60">
        <Send className="w-4 h-4" /> {submitting ? 'Submitting...' : 'Submit Form'}
      </button>
    </form>
  );
};
