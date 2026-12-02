import React, { useState, useEffect, useCallback } from 'react';
import { CreditCard, Award, BookMarked, Bell, Settings, FileText, CheckCircle2, RefreshCw } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from '../ChairmanShared';

export const AdmissionOpsReportsPage = ({ mode = 'payments' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refs, setRefs] = useState({ academicYears: [], branches: [], admissionSettings: {}, numberSequences: [], feeStructures: [] });
  const [payments, setPayments] = useState([]);
  const [seats, setSeats] = useState({ branches: [], sections: [] });
  const [notifications, setNotifications] = useState([]);
  const [reportType, setReportType] = useState('branch-wise');
  const [reportRows, setReportRows] = useState([]);
  const [seqForm, setSeqForm] = useState({ academicYearId: '', prefix: 'ADM', separator: '-', includeYear: true, nextNumber: 1, numberPadding: 4 });
  const [setForm, setSetForm] = useState({
    allowPublicApplications: true,
    requireMandatoryDocsBeforeApprove: true,
    requireFeeBeforeEnrollment: false,
    allowDuplicatePhoneApplications: false,
    autoAssignRollOnEnroll: true,
    defaultApplicationFee: 500,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const refsRes = await apiClient.get('/admissions/reference-options');
      const rData = refsRes?.data || {};
      setRefs(rData);
      if (rData.admissionSettings) {
        setSetForm({
          allowPublicApplications: rData.admissionSettings.allow_public_applications !== false,
          requireMandatoryDocsBeforeApprove: rData.admissionSettings.require_mandatory_docs_before_approve !== false,
          requireFeeBeforeEnrollment: Boolean(rData.admissionSettings.require_fee_before_enrollment),
          allowDuplicatePhoneApplications: Boolean(rData.admissionSettings.allow_duplicate_phone_applications),
          autoAssignRollOnEnroll: rData.admissionSettings.auto_assign_roll_on_enroll !== false,
          defaultApplicationFee: Number(rData.admissionSettings.default_application_fee ?? 500),
        });
      }
      if (!seqForm.academicYearId && rData.academicYears?.[0]) {
        const ay0 = rData.academicYears.find((y) => y.is_current) || rData.academicYears[0];
        const existingSeq = (rData.numberSequences || []).find((s) => Number(s.academic_year_id) === Number(ay0.id));
        setSeqForm({
          academicYearId: ay0.id,
          prefix: existingSeq?.prefix || 'ADM',
          separator: existingSeq?.separator || '-',
          includeYear: existingSeq?.include_year !== false,
          nextNumber: existingSeq?.next_number || 1,
          numberPadding: existingSeq?.number_padding || 4,
        });
      }

      if (mode === 'payments' || mode === 'fee-config') {
        const pRes = await apiClient.get('/admissions/payments');
        setPayments(pRes?.data || []);
      } else if (mode === 'seats') {
        const sRes = await apiClient.get('/admissions/seats');
        setSeats(sRes?.data || { branches: [], sections: [] });
      } else if (mode === 'notifications') {
        const nRes = await apiClient.get('/admissions/notifications');
        setNotifications(nRes?.data || []);
      } else if (mode === 'reports') {
        const repRes = await apiClient.get(`/admissions/reports?reportType=${reportType}`);
        setReportRows(repRes?.data || []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load operation workspace' });
    } finally {
      setLoading(false);
    }
  }, [mode, reportType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVerifyOfflinePayment = async (applicationId, verificationStatus) => {
    try {
      await apiClient.post(
        '/admissions/payments/verify',
        { applicationId, orderId: 'MANUAL_DESK', verificationStatus },
        { headers: { 'Idempotency-Key': `payver-${applicationId}-${Date.now()}` } }
      );
      setNotice({ type: 'success', message: `Payment marked ${verificationStatus}.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Payment verification failed' });
    }
  };

  const handleSaveSeq = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/admissions/number-sequences', {
        ...seqForm,
        academicYearId: Number(seqForm.academicYearId),
        nextNumber: Number(seqForm.nextNumber),
        numberPadding: Number(seqForm.numberPadding),
      });
      setNotice({ type: 'success', message: 'Admission number sequence updated.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save number format' });
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/admissions/settings', setForm);
      setNotice({ type: 'success', message: 'Global admission settings saved.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save settings' });
    }
  };

  const titles = {
    payments: { title: 'Admission Payments & Verification Ledger', sub: 'Verify UTR/offline submissions, track payment receipts, and sync fee gateway collections.' },
    'fee-config': { title: 'Admission Fee & Gateway Configuration', sub: 'Review linked fee structures and payment settlement policies across branches.' },
    seats: { title: 'Admission Seat Availability Monitor', sub: 'Real-time remaining seats computed across published branches and sections.' },
    'number-generation': { title: 'Admission Number Sequence Configuration', sub: 'Configure concurrency-safe sequential admission numbering rules per academic year.' },
    notifications: { title: 'Admission Email Notifications & Retry Queue', sub: 'Audit delivered and failed applicant/parent emails with single-click retry.' },
    reports: { title: 'Admission Reports & Export Hub', sub: 'Generate branch-wise, academic-year, and financial admission reports from PostgreSQL.' },
    settings: { title: 'Admission Settings & Governance Rules', sub: 'Control public portal visibility, mandatory document enforcement, and duplicate detection.' },
  };
  const hdr = titles[mode] || titles.payments;

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Admission Management • Operations & Governance"
        title={hdr.title}
        subtitle={hdr.sub}
        actions={
          <button type="button" onClick={loadData} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {(mode === 'payments' || mode === 'fee-config') && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs text-xs">
          {mode === 'fee-config' && (
            <div className="p-4 border-b border-slate-100 bg-slate-50 grid grid-cols-1 md:grid-cols-3 gap-3">
              {(refs.feeStructures || []).map((fs) => (
                <div key={fs.id} className="p-3 bg-white rounded-xl border border-slate-200">
                  <p className="font-bold text-slate-900">{fs.name}</p>
                  <p className="text-slate-500">{fs.code} · Total Fee: <strong>₹{Number(fs.total_amount).toLocaleString('en-IN')}</strong></p>
                </div>
              ))}
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Application</th>
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Method / Reference</th>
                  <th className="px-4 py-3">Receipt</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.application_id}>
                    <td className="px-4 py-3 font-mono font-bold text-blue-700">{p.application_number}</td>
                    <td className="px-4 py-3 font-semibold">{p.applicant_name} ({p.branch_code})</td>
                    <td className="px-4 py-3 font-bold">₹{Number(p.application_fee_amount || 0).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3">{p.payment_method || '—'} · <span className="font-mono">{p.payment_reference || '—'}</span></td>
                    <td className="px-4 py-3 font-mono">{p.receipt_number || 'Pending'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.payment_status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' :
                        p.payment_status === 'SUBMITTED' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                      }`}>{p.payment_status || 'UNPAID'}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {['SUBMITTED', 'PENDING'].includes(String(p.payment_status)) && (
                        <div className="inline-flex gap-1.5">
                          <button type="button" onClick={() => handleVerifyOfflinePayment(p.application_id, 'VERIFIED')} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">Verify</button>
                          <button type="button" onClick={() => handleVerifyOfflinePayment(p.application_id, 'REJECTED')} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!payments.length && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No payment transactions recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'seats' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Branch-wise Seat Availability</h3>
            {seats.branches.map((b) => (
              <div key={b.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900">{b.branch_code} — {b.branch_name}</p>
                  <p className="text-slate-500">{b.campaign_title} ({b.academic_year_name})</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-emerald-700">{b.remaining_seats} Remaining</p>
                  <p className="text-slate-500">{b.committed_count}/{b.admission_capacity} Committed</p>
                </div>
              </div>
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Section-wise Seat Availability</h3>
            {seats.sections.map((s) => (
              <div key={s.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900">{s.section_code} ({s.branch_code})</p>
                  <p className="text-slate-500">{s.campaign_title}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-blue-700">{s.remaining_seats} Open</p>
                  <p className="text-slate-500">{s.active_students}/{s.admission_capacity} Enrolled</p>
                </div>
              </div>
            ))}
            {!seats.sections.length && <p className="text-slate-400">No section-level admission quotas configured yet.</p>}
          </div>
        </div>
      )}

      {mode === 'number-generation' && (
        <form onSubmit={handleSaveSeq} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs text-xs space-y-4 max-w-2xl">
          <h3 className="text-sm font-bold text-slate-900">Configure Sequential Admission Number Generator</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Academic Year</label>
              <select value={seqForm.academicYearId} onChange={(e) => setSeqForm({ ...seqForm, academicYearId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                {(refs.academicYears || []).map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Prefix</label>
              <input value={seqForm.prefix} onChange={(e) => setSeqForm({ ...seqForm, prefix: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Separator</label>
              <input value={seqForm.separator} onChange={(e) => setSeqForm({ ...seqForm, separator: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Zero Padding</label>
              <input type="number" min={2} max={8} value={seqForm.numberPadding} onChange={(e) => setSeqForm({ ...seqForm, numberPadding: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Next Counter</label>
              <input type="number" min={1} value={seqForm.nextNumber} onChange={(e) => setSeqForm({ ...seqForm, nextNumber: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 self-end pb-2">
              <input type="checkbox" checked={seqForm.includeYear} onChange={(e) => setSeqForm({ ...seqForm, includeYear: e.target.checked })} />
              Include Academic Year Prefix
            </label>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono font-bold text-blue-700">
            Preview Format: {seqForm.prefix.toUpperCase()}{seqForm.separator}{seqForm.includeYear ? '2027' + seqForm.separator : ''}{String(seqForm.nextNumber).padStart(Number(seqForm.numberPadding || 4), '0')}
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Admission Number Format</button>
        </form>
      )}

      {mode === 'notifications' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs text-xs">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Event Type</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {notifications.map((n) => (
                <tr key={n.id}>
                  <td className="px-4 py-3 font-mono">{n.application_number || '—'}</td>
                  <td className="px-4 py-3">{n.recipient_email}</td>
                  <td className="px-4 py-3 font-semibold">{n.notification_type}</td>
                  <td className="px-4 py-3">{n.subject}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      n.delivery_status === 'SENT' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>{n.delivery_status}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.post(`/admissions/notifications/${n.id}/retry`);
                        setNotice({ type: 'success', message: 'Notification re-dispatched.' });
                        loadData();
                      }}
                      className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 font-semibold"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ))}
              {!notifications.length && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No admission notifications logged yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {['branch-wise', 'year-wise', 'payments', 'summary'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setReportType(t)}
                  className={`px-3 py-1.5 rounded-lg font-semibold uppercase ${reportType === t ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <ExportCsvButton
              filename={`admission-report-${reportType}.csv`}
              columns={Object.keys(reportRows[0] || { notice: 'Empty' }).map((k) => ({ key: k, label: k.toUpperCase() }))}
              rows={reportRows}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                <tr>
                  {Object.keys(reportRows[0] || {}).map((k) => <th key={k} className="px-3 py-2">{k.replace(/_/g, ' ')}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportRows.map((row, idx) => (
                  <tr key={idx}>
                    {Object.values(row).map((val, j) => <td key={j} className="px-3 py-2">{String(val ?? '—')}</td>)}
                  </tr>
                ))}
                {!reportRows.length && <tr><td className="px-4 py-6 text-center text-slate-400">No records returned for selected report.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'settings' && (
        <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs text-xs space-y-4 max-w-2xl">
          <h3 className="text-sm font-bold text-slate-900">Admission Policies & Security Governance</h3>
          <div className="space-y-3">
            <label className="flex items-center gap-2 font-semibold text-slate-800">
              <input type="checkbox" checked={setForm.allowPublicApplications} onChange={(e) => setSetForm({ ...setForm, allowPublicApplications: e.target.checked })} />
              Allow public online submissions on /admissions
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-800">
              <input type="checkbox" checked={setForm.requireMandatoryDocsBeforeApprove} onChange={(e) => setSetForm({ ...setForm, requireMandatoryDocsBeforeApprove: e.target.checked })} />
              Enforce mandatory verified documents before application approval
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-800">
              <input type="checkbox" checked={setForm.requireFeeBeforeEnrollment} onChange={(e) => setSetForm({ ...setForm, requireFeeBeforeEnrollment: e.target.checked })} />
              Require verified application/admission fee before enrollment
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-800">
              <input type="checkbox" checked={setForm.allowDuplicatePhoneApplications} onChange={(e) => setSetForm({ ...setForm, allowDuplicatePhoneApplications: e.target.checked })} />
              Allow duplicate phone + DOB applications in the same campaign
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-800">
              <input type="checkbox" checked={setForm.autoAssignRollOnEnroll} onChange={(e) => setSetForm({ ...setForm, autoAssignRollOnEnroll: e.target.checked })} />
              Automatically generate section roll number on enrollment
            </label>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Default Application Fee (₹)</label>
              <input type="number" min={0} value={setForm.defaultApplicationFee} onChange={(e) => setSetForm({ ...setForm, defaultApplicationFee: Number(e.target.value) })} className="w-40 px-3 py-2 rounded-lg border border-slate-200" />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Governance Settings</button>
        </form>
      )}
    </div>
  );
};

export default AdmissionOpsReportsPage;
