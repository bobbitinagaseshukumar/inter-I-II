import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, CheckCircle2, XCircle, Plus } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from '../ChairmanShared';

export const FacultyOpsGovPage = ({ mode = 'attendance' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [facultyList, setFacultyList] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [docs, setDocs] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [salary, setSalary] = useState({ structures: [], payouts: [] });
  const [customFields, setCustomFields] = useState([]);
  const [activity, setActivity] = useState([]);
  const [reportType, setReportType] = useState('directory');
  const [reports, setReports] = useState([]);

  const [attForm, setAttForm] = useState({ facultyId: '', attendanceDate: new Date().toISOString().slice(0, 10), status: 'Present', remarks: '' });
  const [leaveForm, setLeaveForm] = useState({ facultyId: '', leaveTypeCode: 'CL', startDate: new Date().toISOString().slice(0, 10), endDate: new Date().toISOString().slice(0, 10), totalDays: 1, reason: '' });
  const [perfForm, setPerfForm] = useState({ facultyId: '', reviewPeriod: '2026-2027 Term 1', remarks: '', recommendations: '' });
  const [payoutForm, setPayoutForm] = useState({ facultyId: '', payMonth: new Date().toISOString().slice(0, 7), amount: 45000, paymentMode: 'bank_transfer' });
  const [cfForm, setCfForm] = useState({ fieldKey: '', fieldLabel: '', fieldType: 'text', isRequired: false });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const fRes = await apiClient.get('/faculty?limit=100');
      const fRows = fRes?.data?.faculty || [];
      setFacultyList(fRows);
      const fid0 = fRows[0]?.id || '';
      setAttForm((x) => ({ ...x, facultyId: x.facultyId || fid0 }));
      setLeaveForm((x) => ({ ...x, facultyId: x.facultyId || fid0 }));
      setPerfForm((x) => ({ ...x, facultyId: x.facultyId || fid0 }));
      setPayoutForm((x) => ({ ...x, facultyId: x.facultyId || fid0 }));

      if (mode === 'attendance') setAttendance((await apiClient.get('/faculty/attendance'))?.data || []);
      else if (mode === 'leaves') setLeaves((await apiClient.get('/faculty/leaves'))?.data || []);
      else if (mode === 'documents') setDocs((await apiClient.get('/faculty/documents'))?.data || []);
      else if (mode === 'performance') setReviews((await apiClient.get('/faculty/performance'))?.data || []);
      else if (mode === 'salary') setSalary((await apiClient.get('/faculty/salary'))?.data || { structures: [], payouts: [] });
      else if (mode === 'custom-fields') setCustomFields((await apiClient.get('/faculty/custom-fields'))?.data || []);
      else if (mode === 'activity') setActivity((await apiClient.get('/faculty/activity-logs'))?.data || []);
      else if (mode === 'reports') setReports((await apiClient.get(`/faculty/reports?type=${reportType}`))?.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load operation workspace' });
    } finally {
      setLoading(false);
    }
  }, [mode, reportType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const titles = {
    attendance: { title: 'Faculty Attendance Tracking', sub: 'Separate employee attendance register with automatic Leave sync and audit trail.' },
    leaves: { title: 'Faculty Leave Management', sub: 'Submit & adjudicate leave requests with overlap checks, timetable flags & attendance integration.' },
    documents: { title: 'Faculty Private Document Repository', sub: 'Inspect, verify or reject private faculty qualifications, letters and identity uploads.' },
    accounts: { title: 'Faculty Login Accounts & Provisioning', sub: 'Manage portal activation, invite tokens and account links without storing plain-text passwords.' },
    performance: { title: 'Confidential Faculty Performance Reviews', sub: 'Maintain structured term appraisals and recommendations strictly for authorized governance.' },
    salary: { title: 'Faculty Salary Information Integration', sub: 'Connected directly to Accounting expenses (college_expenses) without duplicate salary ledgers.' },
    'custom-fields': { title: 'Faculty Custom Fields Builder', sub: 'Extend faculty HR profiles safely using structured JSON metadata definitions.' },
    activity: { title: 'Faculty Audit & Activity History', sub: 'Chronological ledger of registrations, updates, approvals, and transfers.' },
    reports: { title: 'Faculty Reports & Exports', sub: 'Live SQL directory, qualification, attendance, leave and document compliance reports.' },
  };
  const hdr = titles[mode] || titles.attendance;

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Faculty Management • Governance & Operations"
        title={hdr.title}
        subtitle={hdr.sub}
        actions={
          <button type="button" onClick={loadData} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold inline-flex items-center gap-1">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        }
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {mode === 'attendance' && (
        <div className="space-y-5 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiClient.post('/faculty/attendance', attForm);
              setNotice({ type: 'success', message: 'Faculty attendance marked.' });
              loadData();
            }}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div><label className="font-semibold block mb-1">Faculty *</label><select value={attForm.facultyId} onChange={(e) => setAttForm({ ...attForm, facultyId: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white">{facultyList.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Date *</label><input type="date" value={attForm.attendanceDate} onChange={(e) => setAttForm({ ...attForm, attendanceDate: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Status *</label><select value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white">{['Present', 'Absent', 'On Leave', 'Half Day', 'Late'].map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Remarks</label><input value={attForm.remarks} onChange={(e) => setAttForm({ ...attForm, remarks: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" /></div>
            <button type="submit" className="py-2 rounded-lg bg-blue-600 text-white font-semibold">Mark Attendance</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Remarks</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.map((a) => <tr key={a.id}><td className="px-4 py-3">{String(a.attendance_date).slice(0, 10)}</td><td className="px-4 py-3 font-bold">{a.faculty_name} ({a.employee_code})</td><td className="px-4 py-3 font-semibold">{a.status}</td><td className="px-4 py-3">{a.remarks || '—'}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'leaves' && (
        <div className="space-y-5 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiClient.post('/faculty/leaves', { ...leaveForm, totalDays: Number(leaveForm.totalDays) }, { headers: { 'Idempotency-Key': `lv-${Date.now()}` } });
                setNotice({ type: 'success', message: 'Leave request submitted cleanly.' });
                loadData();
              } catch (err) {
                setNotice({ type: 'error', message: err?.message || 'Leave request rejected' });
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
          >
            <div><label className="font-semibold block mb-1">Faculty *</label><select value={leaveForm.facultyId} onChange={(e) => setLeaveForm({ ...leaveForm, facultyId: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200 bg-white">{facultyList.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Type</label><select value={leaveForm.leaveTypeCode} onChange={(e) => setLeaveForm({ ...leaveForm, leaveTypeCode: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200 bg-white"><option value="CL">CL</option><option value="SL">SL</option><option value="EL">EL</option><option value="DL">DL</option></select></div>
            <div><label className="font-semibold block mb-1">From *</label><input type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">To *</label><input type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Reason *</label><input required value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200" /></div>
            <button type="submit" className="py-2 rounded-lg bg-blue-600 text-white font-semibold">Submit Leave</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Dates & Type</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Adjudicate</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {leaves.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-bold">{l.faculty_name} ({l.employee_code})</td>
                    <td className="px-4 py-3">{l.leave_type_code}: {String(l.start_date).slice(0, 10)} → {String(l.end_date).slice(0, 10)}</td>
                    <td className="px-4 py-3">{l.reason}</td>
                    <td className="px-4 py-3 font-bold">{l.status}</td>
                    <td className="px-4 py-3 text-right">
                      {l.status === 'PENDING' && (
                        <div className="inline-flex gap-1.5">
                          <button type="button" onClick={async () => { await apiClient.post(`/faculty/leaves/${l.id}/decision`, { decision: 'APPROVED', remarks: 'Approved by Admin' }); loadData(); }} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">Approve</button>
                          <button type="button" onClick={async () => { await apiClient.post(`/faculty/leaves/${l.id}/decision`, { decision: 'REJECTED', remarks: 'Rejected due to timetable cover' }); loadData(); }} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'accounts' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs text-xs">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Employee ID</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Official Email</th><th className="px-4 py-3">Login Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {facultyList.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3 font-mono font-bold text-blue-700">{f.employee_code}</td>
                  <td className="px-4 py-3 font-bold">{f.full_name}</td>
                  <td className="px-4 py-3">{f.official_email || '—'}</td>
                  <td className="px-4 py-3">{f.user_id ? (f.login_active ? 'Active' : 'Suspended') : 'Not Provisioned'}</td>
                  <td className="px-4 py-3 text-right">
                    {!f.user_id ? (
                      <button type="button" onClick={async () => { await apiClient.post(`/faculty/${f.id}/account`, { action: 'CREATE' }); loadData(); }} className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold">Create Account</button>
                    ) : (
                      <button type="button" onClick={async () => { await apiClient.post(`/faculty/${f.id}/account`, { action: f.login_active ? 'DEACTIVATE' : 'ACTIVATE' }); loadData(); }} className="px-2.5 py-1 rounded border border-slate-200 font-semibold">{f.login_active ? 'Deactivate' : 'Activate'}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'documents' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs text-xs">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Document</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Verify</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {docs.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3 font-bold">{d.faculty_name} ({d.employee_code})</td>
                  <td className="px-4 py-3">{d.document_title} ({d.original_filename})</td>
                  <td className="px-4 py-3 font-bold">{d.verification_status}</td>
                  <td className="px-4 py-3 text-right space-x-1.5">
                    <button type="button" onClick={async () => { await apiClient.post(`/faculty/documents/${d.id}/verify`, { verificationStatus: 'VERIFIED' }); loadData(); }} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">Verify</button>
                    <button type="button" onClick={async () => { await apiClient.post(`/faculty/documents/${d.id}/verify`, { verificationStatus: 'REJECTED', remarks: 'Illegible' }); loadData(); }} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'performance' && (
        <div className="space-y-5 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiClient.post('/faculty/performance', perfForm, { headers: { 'Idempotency-Key': `perf-${Date.now()}` } });
              setNotice({ type: 'success', message: 'Performance appraisal recorded confidentially.' });
              setPerfForm({ ...perfForm, remarks: '', recommendations: '' });
              loadData();
            }}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div><label className="font-semibold block mb-1">Faculty *</label><select value={perfForm.facultyId} onChange={(e) => setPerfForm({ ...perfForm, facultyId: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white">{facultyList.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Review Period *</label><input required value={perfForm.reviewPeriod} onChange={(e) => setPerfForm({ ...perfForm, reviewPeriod: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Remarks *</label><input required value={perfForm.remarks} onChange={(e) => setPerfForm({ ...perfForm, remarks: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" /></div>
            <button type="submit" className="py-2 rounded-lg bg-blue-600 text-white font-semibold">Record Appraisal</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Period</th><th className="px-4 py-3">Remarks</th><th className="px-4 py-3">Date</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {reviews.map((r) => <tr key={r.id}><td className="px-4 py-3 font-bold">{r.faculty_name}</td><td className="px-4 py-3">{r.review_period}</td><td className="px-4 py-3">{r.remarks}</td><td className="px-4 py-3">{String(r.review_date).slice(0, 10)}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'salary' && (
        <div className="space-y-5 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiClient.post('/faculty/salary/payout', { ...payoutForm, amount: Number(payoutForm.amount) }, { headers: { 'Idempotency-Key': `sal-${Date.now()}` } });
              setNotice({ type: 'success', message: 'Salary disbursement posted cleanly to Accounting Expenses ledger.' });
              loadData();
            }}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div><label className="font-semibold block mb-1">Faculty *</label><select value={payoutForm.facultyId} onChange={(e) => setPayoutForm({ ...payoutForm, facultyId: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white">{facultyList.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Month (YYYY-MM) *</label><input required value={payoutForm.payMonth} onChange={(e) => setPayoutForm({ ...payoutForm, payMonth: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Amount (₹) *</label><input type="number" required value={payoutForm.amount} onChange={(e) => setPayoutForm({ ...payoutForm, amount: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Mode</label><select value={payoutForm.paymentMode} onChange={(e) => setPayoutForm({ ...payoutForm, paymentMode: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"><option value="bank_transfer">Bank Transfer / NEFT</option><option value="cheque">Cheque</option><option value="cash">Cash</option></select></div>
            <button type="submit" className="py-2 rounded-lg bg-emerald-600 text-white font-semibold">Post Salary Payout</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Grade</th><th className="px-4 py-3">Basic Pay</th><th className="px-4 py-3">Allowances</th><th className="px-4 py-3">Deductions</th><th className="px-4 py-3">Net Monthly</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {(salary.structures || []).map((s) => (
                  <tr key={s.faculty_id}><td className="px-4 py-3 font-bold">{s.faculty_name} ({s.employee_code})</td><td className="px-4 py-3">{s.pay_grade}</td><td className="px-4 py-3">₹{Number(s.basic_pay).toLocaleString('en-IN')}</td><td className="px-4 py-3">₹{Number(s.allowances).toLocaleString('en-IN')}</td><td className="px-4 py-3">₹{Number(s.deductions).toLocaleString('en-IN')}</td><td className="px-4 py-3 font-bold text-emerald-700">₹{Number(s.net_monthly_salary).toLocaleString('en-IN')}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'custom-fields' && (
        <div className="space-y-5 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiClient.post('/faculty/custom-fields', cfForm, { headers: { 'Idempotency-Key': `fcf-${Date.now()}` } });
              setCfForm({ fieldKey: '', fieldLabel: '', fieldType: 'text', isRequired: false });
              loadData();
            }}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div><label className="font-semibold block mb-1">Field Label *</label><input required value={cfForm.fieldLabel} onChange={(e) => setCfForm({ ...cfForm, fieldLabel: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Field Key *</label><input required value={cfForm.fieldKey} onChange={(e) => setCfForm({ ...cfForm, fieldKey: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 font-mono" /></div>
            <div><label className="font-semibold block mb-1">Type</label><select value={cfForm.fieldType} onChange={(e) => setCfForm({ ...cfForm, fieldType: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="dropdown">Dropdown</option><option value="boolean">Yes/No</option></select></div>
            <button type="submit" className="py-2 rounded-lg bg-blue-600 text-white font-semibold">Add Custom Field</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
            {customFields.map((c) => <div key={c.id} className="p-2.5 border-b border-slate-100 flex justify-between"><strong>{c.field_label} ({c.field_key})</strong><span>{c.field_type}</span></div>)}
          </div>
        </div>
      )}

      {mode === 'activity' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs text-xs">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Timestamp</th><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Reason</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {activity.map((a) => <tr key={a.id}><td className="px-4 py-3">{String(a.created_at).slice(0, 16).replace('T', ' ')}</td><td className="px-4 py-3 font-bold">{a.faculty_name || 'System'}</td><td className="px-4 py-3 font-mono">{a.action}</td><td className="px-4 py-3">{a.reason}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
          <div className="flex flex-wrap justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {['directory', 'qualifications', 'documents', 'attendance', 'leaves', 'without_login'].map((t) => (
                <button key={t} type="button" onClick={() => setReportType(t)} className={`px-3 py-1.5 rounded-lg font-semibold uppercase ${reportType === t ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>{t.replace('_', ' ')}</button>
              ))}
            </div>
            <ExportCsvButton filename={`faculty-${reportType}.csv`} columns={Object.keys(reports[0] || { status: 'Empty' }).map((k) => ({ key: k, label: k.toUpperCase() }))} rows={reports} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr>{Object.keys(reports[0] || {}).map((k) => <th key={k} className="px-3 py-2">{k.replace(/_/g, ' ')}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((r, i) => <tr key={i}>{Object.values(r).map((v, j) => <td key={j} className="px-3 py-2">{String(v ?? '—')}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default FacultyOpsGovPage;
