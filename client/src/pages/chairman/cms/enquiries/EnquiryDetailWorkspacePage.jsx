import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';

export const EnquiryDetailWorkspacePage = ({ mode = 'detail' }) => {
  const { id } = useParams();
  const [targetId, setTargetId] = useState(id || null);
  const [detail, setDetail] = useState(null);
  const [staff, setStaff] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [assignForm, setAssignForm] = useState({ assigned_user_id: '', reason: '' });
  const [noteText, setNoteText] = useState('');
  const [followupForm, setFollowupForm] = useState({ scheduled_at: '', followup_method: 'phone', notes: '' });
  const [replyForm, setReplyForm] = useState({ subject: '', response_content: '', template_id: '' });
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let activeId = id;
      if (!activeId) {
        const listRes = await apiClient.get('/enquiries', { params: { limit: 1 } });
        activeId = listRes?.data?.items?.[0]?.id || null;
      }
      setTargetId(activeId);
      const [staffRes, tplRes, detRes] = await Promise.all([
        apiClient.get('/enquiries/staff'),
        apiClient.get('/enquiries/templates'),
        activeId ? apiClient.get(`/enquiries/${activeId}`) : Promise.resolve(null),
      ]);
      setStaff(staffRes?.data || []);
      setTemplates(tplRes?.data || []);
      if (detRes?.data) {
        setDetail(detRes.data);
        setReplyForm((prev) => ({
          ...prev,
          subject: prev.subject || `Re: ${detRes.data.enquiry.subject} (${detRes.data.enquiry.reference_number})`,
        }));
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load enquiry workspace' });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssign = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/enquiries/${targetId}/assign`, assignForm);
      setNotice({ type: 'success', message: 'Enquiry assigned and staff notified cleanly.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Assignment failed' });
    }
  };

  const handleStatusChange = async (status) => {
    try {
      await apiClient.patch(`/enquiries/${targetId}/status`, { status });
      setNotice({ type: 'success', message: `Status updated to ${status.replace(/_/g, ' ')}.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Status update failed' });
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/enquiries/${targetId}/notes`, { note: noteText });
      setNoteText('');
      setNotice({ type: 'success', message: 'Confidential internal note added.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to add internal note' });
    }
  };

  const handleScheduleFollowup = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/enquiries/${targetId}/followups`, followupForm);
      setFollowupForm({ scheduled_at: '', followup_method: 'phone', notes: '' });
      setNotice({ type: 'success', message: 'Follow-up reminder scheduled cleanly.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to schedule follow-up' });
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post(`/enquiries/${targetId}/respond`, replyForm);
      setNotice({
        type: res?.data?.delivery_status === 'failed' ? 'warning' : 'success',
        message: `Email reply recorded with status: ${res?.data?.delivery_status}.`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to send reply' });
    }
  };

  const handleConvertAdmission = async () => {
    try {
      const res = await apiClient.post(`/enquiries/${targetId}/convert-admission`);
      setNotice({ type: 'success', message: `Converted to draft application ${res?.data?.application_number} for verification.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Conversion failed' });
    }
  };

  const enq = detail?.enquiry;

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Management • Enquiry Workspace"
        title={enq ? `${enq.reference_number} — ${enq.full_name}` : 'Enquiry Details Workspace'}
        subtitle={enq ? `${enq.subject} • Category: ${enq.enquiry_type}` : 'Select an enquiry to manage assignment, notes, follow-ups, and responses.'}
        actions={
          <Link to="/admin/website/enquiries/all" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Queue
          </Link>
        }
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border">Loading workspace...</div>
      ) : !enq ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border">No enquiry records available yet.</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          {/* LEFT: FULL SUBMISSION RECORD & ACTIONS */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <code className="font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded">{enq.reference_number}</code>
                  <span className="px-2.5 py-1 rounded bg-slate-100 font-bold uppercase">{enq.status.replace(/_/g, ' ')}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['in_progress', 'waiting_for_response', 'resolved', 'closed', 'spam'].map((st) => (
                    <button key={st} type="button" onClick={() => handleStatusChange(st)} className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 font-semibold capitalize">
                      {st.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                <div><span className="text-slate-400 block">Visitor Name</span><strong>{enq.full_name}</strong></div>
                <div><span className="text-slate-400 block">Email / Phone</span><strong>{enq.email} • {enq.phone}</strong></div>
                {enq.branch_interested && <div><span className="text-slate-400 block">Program Interested</span><strong>{enq.branch_interested} ({enq.academic_year_interested || '—'})</strong></div>}
                {enq.parent_guardian_name && <div><span className="text-slate-400 block">Parent / Guardian</span><strong>{enq.parent_guardian_name}</strong></div>}
                <div><span className="text-slate-400 block">Source Page &amp; Form</span><strong>{enq.source_page}</strong></div>
                <div><span className="text-slate-400 block">Submitted At</span><strong>{new Date(enq.created_at).toLocaleString()}</strong></div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="font-bold text-slate-800 mb-1">{enq.subject}</div>
                <p className="text-slate-700 whitespace-pre-line">{enq.message}</p>
              </div>

              {detail.attachments?.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-800">Secure Attachments</div>
                  {detail.attachments.map((att) => (
                    <button
                      key={att.id}
                      type="button"
                      onClick={async () => {
                        try {
                          const blobRes = await apiClient.get(`/enquiries/attachments/${att.id}/download`, {
                            responseType: 'blob',
                          });
                          const url = URL.createObjectURL(blobRes instanceof Blob ? blobRes : new Blob([blobRes]));
                          const link = document.createElement('a');
                          link.href = url;
                          link.download = att.original_filename || 'attachment';
                          link.click();
                          setTimeout(() => URL.revokeObjectURL(url), 1000);
                        } catch (err) {
                          setNotice({ type: 'error', message: err?.message || 'Failed to download attachment' });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-blue-700 mr-2"
                    >
                      <Download className="w-3.5 h-3.5" /> {att.original_filename}
                    </button>
                  ))}
                </div>
              )}

              {enq.enquiry_type === 'visit' && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <div className="font-bold text-emerald-900">Campus Visit Review Controls</div>
                  <div className="flex flex-wrap gap-2">
                    {['approved', 'rescheduled', 'rejected'].map((dec) => (
                      <button
                        key={dec}
                        type="button"
                        onClick={async () => {
                          await apiClient.post(`/enquiries/${targetId}/visit-review`, { decision: dec });
                          await loadData();
                        }}
                        className="px-3 py-1.5 rounded bg-white border border-emerald-300 font-semibold capitalize hover:bg-emerald-100"
                      >
                        {dec} Visit
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {enq.enquiry_type === 'admission' && (
                <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-indigo-900">Admission Workflow Integration</div>
                    <div className="text-[11px] text-indigo-800">
                      {enq.converted_application_id
                        ? `Converted to Admission Application ID: ${enq.converted_application_id}`
                        : 'Create a DRAFT admission application record without auto-approving enrollment.'}
                    </div>
                  </div>
                  {!enq.converted_application_id && (
                    <button type="button" onClick={handleConvertAdmission} className="px-3.5 py-2 rounded-lg bg-indigo-700 text-white font-semibold">
                      Convert to Draft Application
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* RESPONSE COMPOSER & HISTORY */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Visitor Email Response Composer</h3>
              <form onSubmit={handleSendReply} className="space-y-3">
                <select
                  value={replyForm.template_id}
                  onChange={(e) => {
                    const tpl = templates.find((t) => String(t.id) === e.target.value);
                    setReplyForm((prev) => ({
                      ...prev,
                      template_id: e.target.value,
                      response_content: tpl ? tpl.body_html_template : prev.response_content,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">-- Optional: Load Approved Email Template --</option>
                  {templates.map((t) => <option key={t.id} value={t.id}>{t.template_name}</option>)}
                </select>
                <input required placeholder="Email Subject" value={replyForm.subject} onChange={(e) => setReplyForm({ ...replyForm, subject: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <textarea required rows={4} placeholder="Write visitor response (internal notes are never included)..." value={replyForm.response_content} onChange={(e) => setReplyForm({ ...replyForm, response_content: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                  <Send className="w-3.5 h-3.5" /> Send Email Response
                </button>
              </form>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="font-bold text-slate-800">Response Delivery History ({detail.responses?.length || 0})</div>
                {(detail.responses || []).map((r) => (
                  <div key={r.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{r.subject}</div>
                      <div className="text-[11px] text-slate-500">Status: <strong className="uppercase">{r.delivery_status}</strong> • By {r.sent_by_name}</div>
                    </div>
                    {r.delivery_status === 'failed' && (
                      <button type="button" onClick={async () => { await apiClient.post(`/enquiries/responses/${r.id}/retry`); await loadData(); }} className="px-2.5 py-1 rounded bg-amber-100 text-amber-800 font-semibold">
                        Retry Delivery
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: ASSIGNMENT, INTERNAL NOTES, FOLLOW-UPS & HISTORY */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Assign to Authorized Staff</h3>
              <form onSubmit={handleAssign} className="space-y-2.5">
                <select required value={assignForm.assigned_user_id} onChange={(e) => setAssignForm({ ...assignForm, assigned_user_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border bg-white">
                  <option value="">-- Select Employee --</option>
                  {staff.map((st) => <option key={st.id} value={st.id}>{st.name || st.email} ({st.role_name})</option>)}
                </select>
                <input placeholder="Assignment note / instructions" value={assignForm.reason} onChange={(e) => setAssignForm({ ...assignForm, reason: e.target.value })} className="w-full px-3 py-2 rounded-lg border" />
                <button type="submit" className="w-full py-2 rounded-lg bg-slate-900 text-white font-semibold">Assign &amp; Notify Staff</button>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                <Lock className="w-4 h-4 text-amber-600" /> Internal Confidential Staff Notes
              </div>
              <form onSubmit={handleAddNote} className="space-y-2">
                <textarea required rows={2} placeholder="Private staff note (never exposed to visitors)..." value={noteText} onChange={(e) => setNoteText(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
                <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-amber-600 text-white font-semibold">Add Internal Note</button>
              </form>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {(detail.notes || []).map((n) => (
                  <div key={n.id} className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200">
                    <p className="text-slate-800">{n.note}</p>
                    <div className="text-[10px] text-slate-500 mt-1">{n.created_by_name} • {new Date(n.created_at).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Follow-Up Schedule &amp; Outcomes</h3>
              <form onSubmit={handleScheduleFollowup} className="space-y-2">
                <input required type="datetime-local" value={followupForm.scheduled_at} onChange={(e) => setFollowupForm({ ...followupForm, scheduled_at: e.target.value })} className="w-full px-3 py-2 rounded-lg border" />
                <select value={followupForm.followup_method} onChange={(e) => setFollowupForm({ ...followupForm, followup_method: e.target.value })} className="w-full px-3 py-2 rounded-lg border bg-white">
                  <option value="phone">Phone Call</option>
                  <option value="email">Email</option>
                  <option value="in_person">Campus Counseling</option>
                </select>
                <input placeholder="Follow-up goal or notes" value={followupForm.notes} onChange={(e) => setFollowupForm({ ...followupForm, notes: e.target.value })} className="w-full px-3 py-2 rounded-lg border" />
                <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold">Schedule Follow-Up</button>
              </form>
              <div className="space-y-2">
                {(detail.followups || []).map((f) => (
                  <div key={f.id} className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-800">{f.followup_method} • {new Date(f.scheduled_at).toLocaleString()}</div>
                      <div className="text-[11px] text-slate-500">{f.completed_at ? `Outcome: ${f.outcome}` : f.notes || 'Pending completion'}</div>
                    </div>
                    {!f.completed_at && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiClient.post(`/enquiries/followups/${f.id}/complete`, { outcome: 'contacted' });
                          await loadData();
                        }}
                        className="px-2 py-1 rounded bg-emerald-100 text-emerald-800 font-semibold"
                      >
                        Mark Done
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EnquiryDetailWorkspacePage;
