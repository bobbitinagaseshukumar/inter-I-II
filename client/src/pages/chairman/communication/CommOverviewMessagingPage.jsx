import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Send, Users, Archive, Star, Plus } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function CommOverviewMessagingPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [refs, setRefs] = useState({ contacts: [], groups: [], branches: [], sections: [] });
  const [overview, setOverview] = useState(null);
  const [threads, setThreads] = useState([]);
  const [activeThread, setActiveThread] = useState(null);
  const [search, setSearch] = useState('');
  const [replyText, setReplyText] = useState('');
  const [compose, setCompose] = useState({
    subject: '',
    body: '',
    recipientUserId: '',
    groupId: '',
    targetScope: 'users',
    priority: 'normal',
    threadType: mode === 'pt-comm' ? 'parent_faculty' : 'direct',
  });
  const [groupForm, setGroupForm] = useState({ name: '', description: '', groupType: 'faculty_group' });

  const boxType = mode === 'sent' ? 'sent' : 'inbox';

  const loadData = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/communication/v2/reference-options');
      const rData = rRes.data?.data || {};
      setRefs(rData);
      setCompose((p) => ({ ...p, recipientUserId: p.recipientUserId || rData.contacts?.[0]?.id || '' }));

      if (mode === 'overview') {
        const ov = await apiClient.get('/communication/v2/overview');
        setOverview(ov.data?.data || null);
      } else if (mode !== 'compose' && mode !== 'groups') {
        const th = await apiClient.get('/communication/v2/threads', { params: { box: boxType, search } });
        setThreads(th.data?.data || []);
      }
    } catch {
      toast.error('Failed to load communication workspace');
    }
  }, [mode, boxType, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openThread = async (tid) => {
    try {
      await apiClient.post(`/communication/v2/threads/${tid}/read`);
      const res = await apiClient.get(`/communication/v2/threads/${tid}`);
      setActiveThread(res.data?.data || null);
      loadData();
    } catch {
      toast.error('Unable to open thread');
    }
  };

  const sendNewThread = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/communication/v2/threads',
        {
          subject: compose.subject,
          body: compose.body,
          threadType: compose.threadType,
          priority: compose.priority,
          targetScope: compose.targetScope,
          groupId: compose.targetScope === 'group' ? compose.groupId || null : null,
          recipientUserIds: compose.targetScope === 'users' && compose.recipientUserId ? [compose.recipientUserId] : [],
        },
        { headers: { 'Idempotency-Key': `msg-${Date.now()}` } }
      );
      toast.success('Message dispatched securely & notifications recorded');
      setCompose((p) => ({ ...p, subject: '', body: '' }));
      if (mode === 'compose') navigate('/dashboard/chairman/communication/sent');
      else loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to send message');
    }
  };

  const sendReply = async (e) => {
    e.preventDefault();
    if (!activeThread?.thread?.id || !replyText.trim()) return;
    try {
      await apiClient.post(
        `/communication/v2/threads/${activeThread.thread.id}/reply`,
        { body: replyText.trim() },
        { headers: { 'Idempotency-Key': `rep-${Date.now()}` } }
      );
      setReplyText('');
      openThread(activeThread.thread.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Reply failed');
    }
  };

  const saveGroup = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/v2/groups', { ...groupForm, memberUserIds: refs.contacts?.slice(0, 5).map((c) => c.id) || [] });
      toast.success('Communication group created cleanly');
      setGroupForm({ name: '', description: '', groupType: 'faculty_group' });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Group creation failed');
    }
  };

  const c = overview?.cards || {};
  const kpis = [
    { label: 'Unread Messages', value: c.unread_messages ?? 0, to: '/dashboard/chairman/communication/inbox' },
    { label: 'Published Circulars', value: c.published_circulars ?? 0, to: '/dashboard/chairman/communication/circulars' },
    { label: 'Pending Circulars', value: c.pending_circular_approvals ?? 0, to: '/dashboard/chairman/communication/circulars' },
    { label: 'College Announcements', value: c.college_announcements ?? 0, to: '/dashboard/chairman/communication/announcements' },
    { label: 'Class Announcements', value: c.class_announcements ?? 0, to: '/dashboard/chairman/communication/class-announcements' },
    { label: 'Open Complaints', value: c.open_complaints ?? 0, to: '/dashboard/chairman/communication/complaints' },
    { label: 'Resolved Complaints', value: c.resolved_complaints ?? 0, to: '/dashboard/chairman/communication/complaint-resolution' },
    { label: 'Pending Appointments', value: c.pending_appointments ?? 0, to: '/dashboard/chairman/communication/appointments' },
    { label: 'Upcoming PTMs', value: c.upcoming_ptms ?? 0, to: '/dashboard/chairman/communication/ptms' },
    { label: 'Sent Official Emails', value: c.sent_emails ?? 0, to: '/dashboard/chairman/communication/email' },
  ];

  const titles = {
    overview: 'Communication Command Dashboard',
    messaging: 'Internal Messaging & Threads',
    inbox: 'Message Inbox',
    sent: 'Sent Messages Archive',
    compose: 'Compose Institutional Message',
    groups: 'Authorized Message Groups',
    'pt-comm': 'Parent–Teacher Direct Communication',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Institutional Communication</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          <button onClick={() => navigate('/dashboard/chairman/communication/compose')} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700">
            + Compose Message
          </button>
        </div>

        {mode === 'overview' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {kpis.map((k) => (
              <button key={k.label} onClick={() => navigate(k.to)} className="text-left bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-4 shadow-2xs">
                <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                <div className="text-2xl font-bold text-slate-900 mt-1.5">{k.value}</div>
              </button>
            ))}
          </div>
        )}

        {mode === 'groups' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={saveGroup} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Create Communication Group</h2>
              <input value={groupForm.name} onChange={(e) => setGroupForm((p) => ({ ...p, name: e.target.value }))} placeholder="Group Name (e.g. Science HODs)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <select value={groupForm.groupType} onChange={(e) => setGroupForm((p) => ({ ...p, groupType: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="faculty_group">Faculty Group</option>
                <option value="administrative">Administrative Group</option>
                <option value="parents_class">Class Parents Group</option>
                <option value="department">Department Group</option>
              </select>
              <textarea value={groupForm.description} onChange={(e) => setGroupForm((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Purpose..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Create Group</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
              {refs.groups?.map((g) => (
                <div key={g.id} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                  <div><div className="font-bold text-slate-900">{g.name}</div><div className="text-slate-500">{g.group_type} • {g.member_count} member(s)</div></div>
                </div>
              ))}
              {!refs.groups?.length && <p className="text-slate-400 py-8 text-center">No communication groups configured.</p>}
            </div>
          </div>
        )}

        {(mode === 'compose' || mode === 'pt-comm') && (
          <form onSubmit={sendNewThread} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs max-w-2xl">
            <h2 className="text-sm font-bold text-slate-900">Send Direct or Group Message</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select value={compose.targetScope} onChange={(e) => setCompose((p) => ({ ...p, targetScope: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="users">Specific Recipient</option>
                <option value="group">Authorized Group</option>
                <option value="faculty_all">All Faculty</option>
              </select>
              {compose.targetScope === 'users' && (
                <select value={compose.recipientUserId} onChange={(e) => setCompose((p) => ({ ...p, recipientUserId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  {refs.contacts?.map((ct) => <option key={ct.id} value={ct.id}>{ct.display_name} ({ct.role})</option>)}
                </select>
              )}
              {compose.targetScope === 'group' && (
                <select value={compose.groupId} onChange={(e) => setCompose((p) => ({ ...p, groupId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="">Select Group</option>
                  {refs.groups?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              )}
            </div>
            <input value={compose.subject} onChange={(e) => setCompose((p) => ({ ...p, subject: e.target.value }))} placeholder="Subject" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
            <textarea value={compose.body} onChange={(e) => setCompose((p) => ({ ...p, body: e.target.value }))} rows={4} placeholder="Write message..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Send Message</button>
          </form>
        )}

        {(mode === 'messaging' || mode === 'inbox' || mode === 'sent' || mode === 'pt-comm') && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-2">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search conversations..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              {threads.map((t) => (
                <button key={t.id} onClick={() => openThread(t.id)} className={`w-full text-left p-3 rounded-xl border ${activeThread?.thread?.id === t.id ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200'}`}>
                  <div className="flex justify-between font-bold text-slate-900">
                    <span className="truncate">{t.subject}</span>
                    {t.unread_count > 0 && <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px]">{t.unread_count}</span>}
                  </div>
                  <div className="text-slate-500 truncate mt-0.5">{t.last_message_preview}</div>
                </button>
              ))}
              {!threads.length && <p className="text-slate-400 py-8 text-center">No conversations yet.</p>}
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              {activeThread ? (
                <>
                  <div className="border-b border-slate-200 pb-3">
                    <div className="text-sm font-bold text-slate-900">{activeThread.thread?.subject}</div>
                    <div className="text-slate-500">{(activeThread.participants || []).map((p) => `${p.email} (${p.role})`).join(', ')}</div>
                  </div>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {(activeThread.messages || []).map((m) => (
                      <div key={m.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="flex justify-between text-[11px] text-slate-500"><strong>{m.sender_email} ({m.sender_role})</strong><span>{new Date(m.created_at).toLocaleString()}</span></div>
                        <p className="text-slate-800 mt-1">{m.body}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={sendReply} className="flex gap-2 pt-2">
                    <input value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Write reply..." className="flex-1 px-3 py-2 border border-slate-200 rounded-xl" required />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Reply</button>
                  </form>
                </>
              ) : (
                <p className="text-slate-400 py-14 text-center">Select a conversation thread to view messages.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
