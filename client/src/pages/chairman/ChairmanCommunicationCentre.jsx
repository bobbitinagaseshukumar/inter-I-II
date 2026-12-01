import React, { useState, useEffect, useCallback } from 'react';
import { Mail, Send, RefreshCw, Megaphone, Bell } from 'lucide-react';
import apiClient from '../../api/client';
import { ChairmanHeader, ToastBanner, FilePickerButton } from './ChairmanShared';
import { PublicationsHubTab } from '../superadmin/tabs/PublicationsHubTab';
import { formatDate } from '../../components/fees/feeUtils';

export const ChairmanCommunicationCentre = ({ mode = 'email' }) => {
  const [notice, setNotice] = useState(null);
  const [branches, setBranches] = useState([]);
  const [sections, setSections] = useState([]);
  const [logs, setLogs] = useState([]);
  const [sending, setSending] = useState(false);

  const [emailForm, setEmailForm] = useState({
    recipient_group: 'selected',
    recipient_email: '',
    branch_id: '',
    section_id: '',
    subject: '',
    body_html: '',
    attachment_name: '',
    attachment_url: '',
  });

  const loadEmailCentre = useCallback(async () => {
    const [bRes, sRes, lRes] = await Promise.allSettled([
      apiClient.get('/academics/branches'),
      apiClient.get('/academics/sections'),
      apiClient.get('/chairman-control/emails'),
    ]);
    if (bRes.status === 'fulfilled') setBranches(bRes.value?.data || []);
    if (sRes.status === 'fulfilled') setSections(sRes.value?.data || []);
    if (lRes.status === 'fulfilled') setLogs(lRes.value?.data || []);
  }, []);

  useEffect(() => {
    if (mode === 'email' || mode === 'notifications') loadEmailCentre();
  }, [mode, loadEmailCentre]);

  const handleSendEmail = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiClient.post('/chairman-control/emails/send', emailForm);
      const count = res?.data?.totalRecipients ?? 1;
      setNotice({ type: 'success', message: `Dispatch processed for ${count} recipient(s). Check delivery status below.` });
      setEmailForm({ recipient_group: 'selected', recipient_email: '', branch_id: '', section_id: '', subject: '', body_html: '', attachment_name: '', attachment_url: '' });
      await loadEmailCentre();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to send email.' });
    } finally {
      setSending(false);
    }
  };

  const handleRetryEmail = async (logId) => {
    try {
      await apiClient.post(`/chairman-control/emails/${logId}/retry`);
      setNotice({ type: 'success', message: `Retried email dispatch #${logId}.` });
      await loadEmailCentre();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Retry failed.' });
    }
  };

  if (mode === 'circulars' || mode === 'announcements') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Communication Centre • Part 14"
          title={mode === 'circulars' ? 'Official Notices & Circulars' : 'Campus & Role Announcements'}
          subtitle="Create, pin, schedule, edit, archive, and publish official circulars directly to portals and the college notice board."
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
          <PublicationsHubTab showNotification={(msg, type) => setNotice({ message: msg, type })} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Communication Centre • Part 14"
        title={mode === 'notifications' ? 'Institutional Alerts & Notification Dispatch' : 'Official College Email Composer & Delivery Logs'}
        subtitle="Send official branded emails to Students, Parents, Faculty, Accountants, Branches, or custom addresses with live Brevo delivery & retry tracking."
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <form onSubmit={handleSendEmail} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
          {mode === 'notifications' ? <Bell className="w-4 h-4 text-blue-600" /> : <Mail className="w-4 h-4 text-blue-600" />}
          <span>Compose Official Dispatch</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Target Audience Group *</label>
            <select value={emailForm.recipient_group} onChange={(e) => setEmailForm({ ...emailForm, recipient_group: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="selected">Specific Email(s) / Custom</option>
              <option value="all_students">All Students</option>
              <option value="parents">All Parents / Guardians</option>
              <option value="faculty">All Faculty & Lecturers</option>
              <option value="accountants">All Accountants</option>
              <option value="branch_section">Specific Branch / Section Students</option>
            </select>
          </div>

          {emailForm.recipient_group === 'selected' && (
            <div className="sm:col-span-2">
              <label className="font-semibold text-slate-700 block mb-1">Recipient Email(s) (comma separated) *</label>
              <input required placeholder="student@college.edu, parent@gmail.com" value={emailForm.recipient_email} onChange={(e) => setEmailForm({ ...emailForm, recipient_email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
          )}

          {emailForm.recipient_group === 'branch_section' && (
            <>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Branch</label>
                <select value={emailForm.branch_id} onChange={(e) => setEmailForm({ ...emailForm, branch_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="">All Branches</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Section</label>
                <select value={emailForm.section_id} onChange={(e) => setEmailForm({ ...emailForm, section_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="">All Sections</option>
                  {sections.map((s) => <option key={s.id} value={s.id}>{s.branch_code} — {s.name}</option>)}
                </select>
              </div>
            </>
          )}

          <div className="sm:col-span-2 lg:col-span-4">
            <label className="font-semibold text-slate-700 block mb-1">Subject *</label>
            <input required placeholder="Important Academic Circular: Pre-Final Schedule & Fee Reminder" value={emailForm.subject} onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
          </div>
        </div>

        <div>
          <label className="font-semibold text-slate-700 block mb-1">Message Body *</label>
          <textarea required rows={5} placeholder="Write the official notice or formatted announcement message..." value={emailForm.body_html} onChange={(e) => setEmailForm({ ...emailForm, body_html: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-3">
            <FilePickerButton
              label={emailForm.attachment_name ? `Attached: ${emailForm.attachment_name}` : 'Attach Circular PDF / Image'}
              onFileLoaded={(res) => {
                if (res?.error) setNotice({ type: 'error', message: res.error });
                else if (res?.dataUrl) setEmailForm({ ...emailForm, attachment_name: res.name, attachment_url: res.dataUrl });
              }}
            />
          </div>

          <button disabled={sending} type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold">
            <Send className="w-4 h-4" />
            <span>{sending ? 'Sending Dispatch...' : 'Send Official Email'}</span>
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 flex items-center gap-2"><Megaphone className="w-4 h-4 text-blue-600" /> Sent Email & Delivery Audit Log ({logs.length})</span>
          <button type="button" onClick={loadEmailCentre} className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"><RefreshCw className="w-3 h-3" /> Refresh</button>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
            <tr><th className="px-4 py-3">Recipient</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Sent At</th><th className="px-4 py-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No dispatches logged yet.</td></tr>
            ) : logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{l.recipient_email}</div>
                  <div className="text-[10px] text-slate-400 uppercase">{l.recipient_group}</div>
                </td>
                <td className="px-4 py-3 text-slate-700">{l.subject}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${l.status === 'sent' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {l.status}
                  </span>
                  {l.error_message && <div className="text-[10px] text-rose-600 mt-0.5">{l.error_message}</div>}
                </td>
                <td className="px-4 py-3 text-slate-500">{formatDate(l.created_at)}</td>
                <td className="px-4 py-3 text-right">
                  {l.status === 'failed' && (
                    <button type="button" onClick={() => handleRetryEmail(l.id)} className="px-2.5 py-1 rounded border border-blue-200 text-blue-700 hover:bg-blue-50 font-semibold">
                      Retry
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ChairmanCommunicationCentre;
