import React, { useState, useEffect, useCallback } from 'react';
import { FileText, Megaphone, AlertTriangle, Bookmark } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function CommCircularsNoticesPage({ mode = 'circulars' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ branches: [], sections: [], subjects: [] });
  const [circulars, setCirculars] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [notices, setNotices] = useState([]);
  const [emergencies, setEmergencies] = useState([]);

  const [circForm, setCircForm] = useState({ title: '', category: 'Academic', description: '', targetAudience: 'all', requiresApproval: true, status: 'pending_approval' });
  const [annForm, setAnnForm] = useState({ title: '', content: '', category: 'general', audience: 'all', announcementScope: mode === 'class-announcements' ? 'class' : 'college', priority: 'normal', isPinned: false, sectionId: '' });
  const [emForm, setEmForm] = useState({ title: '', message: '', targetAudience: 'all', confirmedLargeBroadcast: false });

  const loadData = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/communication/v2/reference-options');
      setRefs(rRes.data?.data || {});
      setAnnForm((p) => ({ ...p, announcementScope: mode === 'class-announcements' ? 'class' : 'college' }));

      if (mode === 'circulars' || mode === 'create-circular') {
        setCirculars((await apiClient.get('/communication/v2/circulars')).data?.data || []);
      } else if (mode === 'announcements' || mode === 'class-announcements') {
        const sc = mode === 'class-announcements' ? 'class' : 'college';
        setAnnouncements((await apiClient.get('/communication/v2/announcements', { params: { scope: sc } })).data?.data || []);
      } else if (mode === 'notice-board') {
        setNotices((await apiClient.get('/communication/v2/notice-board')).data?.data || []);
      } else if (mode === 'emergency') {
        setEmergencies((await apiClient.get('/communication/v2/emergency')).data?.data || []);
      }
    } catch {
      toast.error('Failed to load circular / notice repository');
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitCircular = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/v2/circulars', circForm);
      toast.success('Official circular saved cleanly');
      setCircForm({ title: '', category: 'Academic', description: '', targetAudience: 'all', requiresApproval: true, status: 'pending_approval' });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Circular save failed');
    }
  };

  const actCircular = async (id, decision) => {
    try {
      await apiClient.post(`/communication/v2/circulars/${id}/review`, { decision });
      toast.success(`Circular ${decision} completed`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Action failed');
    }
  };

  const submitAnnouncement = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/v2/announcements', {
        ...annForm,
        sectionId: annForm.sectionId ? Number(annForm.sectionId) : null,
      });
      toast.success('Announcement published cleanly');
      setAnnForm((p) => ({ ...p, title: '', content: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Publish failed');
    }
  };

  const submitEmergency = async (e) => {
    e.preventDefault();
    if (!emForm.confirmedLargeBroadcast) {
      toast.error('Please tick broadcast confirmation checkbox before dispatching');
      return;
    }
    try {
      await apiClient.post('/communication/v2/emergency', emForm, { headers: { 'Idempotency-Key': `em-${Date.now()}` } });
      toast.success('Emergency alert dispatched & logged cleanly');
      setEmForm({ title: '', message: '', targetAudience: 'all', confirmedLargeBroadcast: false });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Broadcast failed');
    }
  };

  const titles = {
    circulars: 'Official Circulars & Approval Workflow',
    'create-circular': 'Create & Issue Official Circular',
    announcements: 'College-Wide Announcements',
    'class-announcements': 'Class & Section Announcements (Classroom Integrated)',
    'notice-board': 'Institution Notice Board',
    emergency: 'Emergency Broadcast Notifications',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Broadcasts & Notices</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {(mode === 'circulars' || mode === 'create-circular') && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={submitCircular} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Create Official Circular</h2>
              <input value={circForm.title} onChange={(e) => setCircForm((p) => ({ ...p, title: e.target.value }))} placeholder="Circular Title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <select value={circForm.category} onChange={(e) => setCircForm((p) => ({ ...p, category: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  {['Academic', 'Examination', 'Attendance', 'Fee-related', 'Holiday', 'Administrative', 'Parent information', 'General'].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={circForm.targetAudience} onChange={(e) => setCircForm((p) => ({ ...p, targetAudience: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  {['all', 'students', 'parents', 'faculty', 'staff'].map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <textarea value={circForm.description} onChange={(e) => setCircForm((p) => ({ ...p, description: e.target.value }))} rows={3} placeholder="Official text..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Circular</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              {circulars.map((c) => (
                <div key={c.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{c.circular_number} • {c.title}</div>
                    <div className="text-slate-500">{c.category} • Audience: {c.target_audience} • Status: <strong>{c.status}</strong> (v{c.version_number})</div>
                  </div>
                  <div className="flex gap-2">
                    {c.status === 'pending_approval' && <button onClick={() => actCircular(c.id, 'APPROVE')} className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve</button>}
                    {c.status !== 'published' && <button onClick={() => actCircular(c.id, 'PUBLISH')} className="px-3 py-1 rounded-lg bg-blue-600 text-white font-semibold">Publish</button>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(mode === 'announcements' || mode === 'class-announcements') && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={submitAnnouncement} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Publish Announcement</h2>
              <input value={annForm.title} onChange={(e) => setAnnForm((p) => ({ ...p, title: e.target.value }))} placeholder="Title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <select value={annForm.audience} onChange={(e) => setAnnForm((p) => ({ ...p, audience: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {['all', 'students', 'parents', 'faculty', 'first_year', 'second_year'].map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
              {mode === 'class-announcements' && (
                <select value={annForm.sectionId} onChange={(e) => setAnnForm((p) => ({ ...p, sectionId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="">All Authorized Sections</option>
                  {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
                </select>
              )}
              <textarea value={annForm.content} onChange={(e) => setAnnForm((p) => ({ ...p, content: e.target.value }))} rows={3} placeholder="Details..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <label className="flex items-center gap-2"><input type="checkbox" checked={annForm.isPinned} onChange={(e) => setAnnForm((p) => ({ ...p, isPinned: e.target.checked }))} /> Pin to Top of Notice Board</label>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Publish Announcement</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="p-3.5 rounded-xl border border-slate-200">
                  <div className="font-bold text-slate-900">{a.is_pinned ? 'PINNED • ' : ''}{a.title}</div>
                  <div className="text-slate-600 mt-1">{a.content}</div>
                  <div className="text-[11px] text-slate-400 mt-1">Scope: {a.announcement_scope} • Audience: {a.audience}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'notice-board' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
            {notices.map((n) => (
              <div key={`${n.notice_kind}-${n.id}`} className="p-3.5 rounded-xl border border-slate-200 flex justify-between items-start gap-2">
                <div>
                  <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">{n.notice_kind}</span>
                  <div className="font-bold text-slate-900 mt-1">{n.title}</div>
                  <p className="text-slate-600 mt-0.5">{n.description || n.content}</p>
                </div>
                <button onClick={() => apiClient.post('/communication/v2/notice-board/bookmark', { noticeKind: n.notice_kind, noticeId: n.id }).then(loadData)} className="px-3 py-1 rounded-lg bg-slate-100 font-semibold">
                  {n.is_bookmarked ? 'Bookmarked' : 'Bookmark'}
                </button>
              </div>
            ))}
          </div>
        )}

        {mode === 'emergency' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={submitEmergency} className="bg-rose-50/40 border border-rose-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-rose-900 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> Issue Emergency Alert</h2>
              <input value={emForm.title} onChange={(e) => setEmForm((p) => ({ ...p, title: e.target.value }))} placeholder="Urgent Title" className="w-full px-3 py-2 border border-rose-200 rounded-xl bg-white" required />
              <textarea value={emForm.message} onChange={(e) => setEmForm((p) => ({ ...p, message: e.target.value }))} rows={3} placeholder="Critical safety / closure details..." className="w-full px-3 py-2 border border-rose-200 rounded-xl bg-white" required />
              <label className="flex items-center gap-2 font-semibold text-rose-900">
                <input type="checkbox" checked={emForm.confirmedLargeBroadcast} onChange={(e) => setEmForm((p) => ({ ...p, confirmedLargeBroadcast: e.target.checked }))} />
                Confirm emergency broadcast to all selected portals
              </label>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-rose-600 text-white font-semibold">Send Emergency Broadcast</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              {emergencies.map((e) => (
                <div key={e.id} className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/20">
                  <div className="font-bold text-slate-900">{e.title}</div>
                  <p className="text-slate-700 mt-1">{e.message}</p>
                  <div className="text-[11px] text-slate-500 mt-1">Delivered to {e.recipient_count} recipients by {e.issued_by_email}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
