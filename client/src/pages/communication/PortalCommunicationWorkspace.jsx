import React, { useState, useEffect, useCallback } from 'react';
import { Bell, Mail, MessageSquare, Calendar, Megaphone } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalCommunicationWorkspace({ roleMode = 'student', defaultTab = 'notices' }) {
  const toast = useToast();
  const [tab, setTab] = useState(defaultTab);
  const [notices, setNotices] = useState([]);
  const [threads, setThreads] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [ptms, setPtms] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [compForm, setCompForm] = useState({ category: 'Academic', subject: '', description: '' });
  const [msgForm, setMsgForm] = useState({ recipientUserId: '', subject: '', body: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rRes, nbRes, thRes, cmpRes, aptRes, ptmRes] = await Promise.all([
        apiClient.get('/communication/v2/reference-options'),
        apiClient.get('/communication/v2/notice-board'),
        apiClient.get('/communication/v2/threads', { params: { box: 'inbox' } }),
        apiClient.get('/communication/v2/complaints', { params: { onlyMine: 'true' } }),
        apiClient.get('/communication/v2/appointments'),
        apiClient.get('/communication/v2/ptms'),
      ]);
      const cList = rRes.data?.data?.contacts || [];
      setContacts(cList);
      setMsgForm((p) => ({ ...p, recipientUserId: p.recipientUserId || cList[0]?.id || '' }));
      setNotices(nbRes.data?.data || []);
      setThreads(thRes.data?.data || []);
      setComplaints(cmpRes.data?.data || []);
      setAppointments(aptRes.data?.data || []);
      setPtms(ptmRes.data?.data || []);
    } catch {
      toast.error('Failed to load communication portal');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const sendMsg = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/v2/threads', { ...msgForm, recipientUserIds: [msgForm.recipientUserId] }, { headers: { 'Idempotency-Key': `pm-${Date.now()}` } });
      toast.success('Message sent cleanly');
      setMsgForm((p) => ({ ...p, subject: '', body: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to send message');
    }
  };

  const fileComplaint = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/communication/v2/complaints', compForm);
      toast.success(`Complaint ${res.data?.data?.complaint_ticket} registered`);
      setCompForm({ category: 'Academic', subject: '', description: '' });
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Complaint submission failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-wrap justify-between items-center gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">{roleMode.toUpperCase()} Communication Hub</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">Notices, Messages, Complaints & Meetings</h1>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: 'notices', label: `Notices (${notices.length})` },
              { id: 'messages', label: `Messages (${threads.length})` },
              { id: 'complaints', label: `Complaints (${complaints.length})` },
              { id: 'meetings', label: `PTM & Appointments (${ptms.length + appointments.length})` },
            ].map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`px-3 py-1.5 rounded-xl font-semibold ${tab === t.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'notices' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
            {notices.map((n) => (
              <div key={`${n.notice_kind}-${n.id}`} className="p-3.5 rounded-xl border border-slate-200">
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">{n.notice_kind}</span>
                <div className="font-bold text-slate-900 mt-1">{n.title}</div>
                <p className="text-slate-600 mt-0.5">{n.description || n.content}</p>
              </div>
            ))}
            {!notices.length && <p className="text-slate-400 py-8 text-center">No active notices right now.</p>}
          </div>
        )}

        {tab === 'messages' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={sendMsg} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Message Authorized Staff</h2>
              <select value={msgForm.recipientUserId} onChange={(e) => setMsgForm((p) => ({ ...p, recipientUserId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {contacts.map((c) => <option key={c.id} value={c.id}>{c.display_name} ({c.role})</option>)}
              </select>
              <input value={msgForm.subject} onChange={(e) => setMsgForm((p) => ({ ...p, subject: e.target.value }))} placeholder="Subject" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <textarea value={msgForm.body} onChange={(e) => setMsgForm((p) => ({ ...p, body: e.target.value }))} rows={3} placeholder="Write message..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Send Message</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              {threads.map((t) => (
                <div key={t.id} className="p-3.5 rounded-xl border border-slate-200">
                  <div className="font-bold text-slate-900">{t.subject}</div>
                  <div className="text-slate-500 mt-0.5">{t.last_message_preview}</div>
                </div>
              ))}
              {!threads.length && <p className="text-slate-400 py-8 text-center">Your inbox is empty.</p>}
            </div>
          </div>
        )}

        {tab === 'complaints' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={fileComplaint} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Submit Formal Complaint</h2>
              <select value={compForm.category} onChange={(e) => setCompForm((p) => ({ ...p, category: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {['Academic', 'Classroom facilities', 'Library', 'Fee-related', 'Other'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input value={compForm.subject} onChange={(e) => setCompForm((p) => ({ ...p, subject: e.target.value }))} placeholder="Subject" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <textarea value={compForm.description} onChange={(e) => setCompForm((p) => ({ ...p, description: e.target.value }))} rows={3} placeholder="Details..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Submit Ticket</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              {complaints.map((c) => (
                <div key={c.id} className="p-3.5 rounded-xl border border-slate-200">
                  <div className="font-bold text-slate-900">{c.complaint_ticket} • {c.subject}</div>
                  <div className="text-slate-500 mt-0.5">Status: <strong>{c.status}</strong> {c.resolution_summary ? `• Resolution: ${c.resolution_summary}` : ''}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'meetings' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
            {ptms.map((m) => (
              <div key={m.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between items-center">
                <div><div className="font-bold text-slate-900">{m.title}</div><div className="text-slate-500">{String(m.meeting_date).slice(0, 10)} • Status: {m.rsvp_status || m.status}</div></div>
                {roleMode === 'parent' && m.student_id && (
                  <button onClick={() => apiClient.post(`/communication/v2/ptms/${m.id}/rsvp`, { studentId: m.student_id, rsvpStatus: 'confirmed' }).then(loadAll)} className="px-3 py-1 rounded bg-emerald-600 text-white font-semibold">Confirm RSVP</button>
                )}
              </div>
            ))}
            {appointments.map((a) => (
              <div key={a.id} className="p-3.5 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900">{a.appointment_code} • {a.purpose}</div>
                <div className="text-slate-500">{String(a.preferred_date).slice(0, 10)} • Status: <strong>{a.status}</strong></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
