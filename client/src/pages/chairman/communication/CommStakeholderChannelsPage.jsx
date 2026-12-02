import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function CommStakeholderChannelsPage({ mode = 'parent-comm' }) {
  const toast = useToast();
  const [contacts, setContacts] = useState([]);
  const [threads, setThreads] = useState([]);
  const [recipientUserId, setRecipientUserId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const roleFilter = mode === 'parent-comm' ? 'parent' : mode === 'student-comm' ? 'student' : 'faculty';

  const loadData = useCallback(async () => {
    try {
      const [rRes, tRes] = await Promise.all([
        apiClient.get('/communication/v2/reference-options'),
        apiClient.get('/communication/v2/threads', { params: { box: 'inbox' } }),
      ]);
      const filtered = (rRes.data?.data?.contacts || []).filter((c) => c.role === roleFilter || c.role === 'faculty' || c.role === 'principal');
      setContacts(filtered);
      setRecipientUserId((p) => p || filtered[0]?.id || '');
      setThreads(tRes.data?.data || []);
    } catch {
      toast.error('Failed to load stakeholder communication channel');
    }
  }, [roleFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sendDirect = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/communication/v2/threads',
        { subject, body, threadType: 'direct', recipientUserIds: recipientUserId ? [recipientUserId] : [] },
        { headers: { 'Idempotency-Key': `stk-${Date.now()}` } }
      );
      toast.success('Stakeholder message sent securely');
      setSubject('');
      setBody('');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Send failed');
    }
  };

  const titles = {
    'parent-comm': 'Parent Communication & Progress Correspondence',
    'student-comm': 'Student Communication & Academic Guidance Desk',
    'faculty-comm': 'Faculty & Department Communication Desk',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Stakeholder Messaging Channel</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          <form onSubmit={sendDirect} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Message Authorized {roleFilter.toUpperCase()}</h2>
            <select value={recipientUserId} onChange={(e) => setRecipientUserId(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
              {contacts.map((c) => <option key={c.id} value={c.id}>{c.display_name} ({c.role})</option>)}
            </select>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} placeholder="Message body..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Send Message</button>
          </form>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900">Recent Stakeholder Threads ({threads.length})</h2>
            {threads.map((t) => (
              <div key={t.id} className="p-3.5 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900">{t.subject}</div>
                <div className="text-slate-500 mt-0.5">{t.last_message_preview}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
