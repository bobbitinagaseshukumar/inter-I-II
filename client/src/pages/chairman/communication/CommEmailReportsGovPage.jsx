import React, { useState, useEffect, useCallback } from 'react';
import { Download, Printer } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function CommEmailReportsGovPage({ mode = 'email' }) {
  const toast = useToast();
  const [templates, setTemplates] = useState([]);
  const [emailLogs, setEmailLogs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [reports, setReports] = useState([]);
  const [reportType, setReportType] = useState('total_communication');
  const [settings, setSettings] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [emailForm, setEmailForm] = useState({ templateCode: 'OFFICIAL_CIRCULAR', recipientGroup: 'students', customSubject: '', customHtml: '' });

  const loadData = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/communication/v2/reference-options');
      setSettings(rRes.data?.data?.settings || {});

      if (mode === 'email' || mode === 'email-templates') {
        const [tRes, lRes] = await Promise.all([apiClient.get('/communication/v2/email-templates'), apiClient.get('/communication/v2/emails/logs')]);
        setTemplates(tRes.data?.data || []);
        setEmailLogs(lRes.data?.data || []);
      } else if (mode === 'notifications') {
        setNotifications((await apiClient.get('/communication/v2/notifications')).data?.data || []);
      } else if (mode === 'reports') {
        setReports((await apiClient.get('/communication/v2/reports', { params: { type: reportType } })).data?.data || []);
      } else if (mode === 'activity') {
        setAuditLogs((await apiClient.get('/communication/v2/activity')).data?.data || []);
      }
    } catch {
      toast.error('Failed to load email / notification governance console');
    }
  }, [mode, reportType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sendEmailCampaign = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/v2/emails/send', emailForm, { headers: { 'Idempotency-Key': `eml-${Date.now()}` } });
      toast.success('Official email dispatched & logged cleanly');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Dispatch failed');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/communication/v2/settings', {
        allowAnonymousFeedback: Boolean(settings.allow_anonymous_feedback),
        allowStudentBulkBroadcast: Boolean(settings.allow_student_bulk_broadcast),
        allowParentBulkBroadcast: Boolean(settings.allow_parent_bulk_broadcast),
        requireCircularApproval: Boolean(settings.require_circular_approval),
        maxMessageLength: Number(settings.max_message_length || 5000),
      });
      toast.success('Communication governance settings updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Update failed');
    }
  };

  const exportCsv = () => {
    if (!reports.length) return;
    const cols = Object.keys(reports[0]);
    const csv = [cols.join(','), ...reports.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `communication_${reportType}.csv`;
    a.click();
  };

  const titles = {
    email: 'Official Email Dispatch & Delivery Status',
    'email-templates': 'Editable Versioned Email Templates',
    notifications: 'Multi-Channel Notification History',
    reports: '17-Type Communication Analytics & Exports',
    settings: 'Communication Privacy & Messaging Policies',
    activity: 'Communication Activity & Audit Trail',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Delivery & Compliance</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {(mode === 'email' || mode === 'email-templates') && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={sendEmailCampaign} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Dispatch Templated Email</h2>
              <select value={emailForm.templateCode} onChange={(e) => setEmailForm((p) => ({ ...p, templateCode: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {templates.map((t) => <option key={t.id} value={t.template_code}>{t.template_name}</option>)}
              </select>
              <select value={emailForm.recipientGroup} onChange={(e) => setEmailForm((p) => ({ ...p, recipientGroup: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {['students', 'parents', 'faculty', 'all'].map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              <input value={emailForm.customSubject} onChange={(e) => setEmailForm((p) => ({ ...p, customSubject: e.target.value }))} placeholder="Subject Override (optional)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <textarea value={emailForm.customHtml} onChange={(e) => setEmailForm((p) => ({ ...p, customHtml: e.target.value }))} rows={3} placeholder="Body override (optional)..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Dispatch & Log Email</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">{mode === 'email-templates' ? 'Editable System Templates' : 'Email Delivery Logs'}</h2>
              {(mode === 'email-templates' ? templates : emailLogs).map((item) => (
                <div key={item.id} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-slate-900">{item.template_name || item.subject}</div>
                    <div className="text-slate-500">{item.subject_template || `${item.recipient_group} • ${item.recipient_count} recips • Status: ${item.status}`}</div>
                  </div>
                  {item.status === 'failed' && <button onClick={() => apiClient.post(`/communication/v2/emails/${item.id}/retry`).then(loadData)} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">Retry</button>}
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'notifications' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
            {notifications.map((n) => (
              <div key={n.id} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                <div>
                  <div className="font-bold text-slate-900">{n.title}</div>
                  <div className="text-slate-500">{n.recipient_email} • {n.channel} • {n.delivery_status} • {n.is_read ? 'Read' : 'Unread'}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {mode === 'reports' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4 text-xs">
            <div className="flex flex-wrap justify-between gap-2">
              <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-semibold">
                {['total_communication', 'circular_publication', 'announcement', 'message_activity', 'complaint_summary', 'feedback_summary', 'appointment', 'ptm_attendance', 'email_delivery', 'notification_delivery'].map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, ' ').toUpperCase()}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <button onClick={exportCsv} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 font-semibold"><Download className="w-3.5 h-3.5" /> CSV / Excel</button>
                <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-blue-600 text-white font-semibold"><Printer className="w-3.5 h-3.5" /> Print PDF</button>
              </div>
            </div>
            <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 overflow-x-auto text-[11px]">{JSON.stringify(reports, null, 2)}</pre>
          </div>
        )}

        {mode === 'settings' && (
          <form onSubmit={saveSettings} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs max-w-xl">
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settings.allow_anonymous_feedback)} onChange={(e) => setSettings((p) => ({ ...p, allow_anonymous_feedback: e.target.checked }))} /> Allow Anonymous Student/Parent Feedback</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settings.require_circular_approval)} onChange={(e) => setSettings((p) => ({ ...p, require_circular_approval: e.target.checked }))} /> Require Executive Approval Before Publishing Circulars</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settings.allow_student_bulk_broadcast)} onChange={(e) => setSettings((p) => ({ ...p, allow_student_bulk_broadcast: e.target.checked }))} /> Permit Student Bulk Messaging (Default OFF)</label>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Institutional Settings</button>
          </form>
        )}

        {mode === 'activity' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2 text-xs">
            {auditLogs.map((l) => (
              <div key={l.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                <span><strong>{l.module}</strong> • {l.action} • {l.actor_email || l.actor_role}</span>
                <span className="text-slate-400">{new Date(l.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
