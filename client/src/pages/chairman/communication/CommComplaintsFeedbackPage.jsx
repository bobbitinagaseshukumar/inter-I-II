import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function CommComplaintsFeedbackPage({ mode = 'complaints' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ contacts: [], branches: [] });
  const [complaints, setComplaints] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [detail, setDetail] = useState(null);
  const [internalNote, setInternalNote] = useState('');

  const [compForm, setCompForm] = useState({ category: 'Academic', subject: '', description: '', priority: 'normal', isConfidential: false });
  const [fbForm, setFbForm] = useState({ category: 'academic', title: '', description: '', isAnonymous: false });

  const isFbMode = mode === 'feedback' || mode === 'feedback-review';

  const loadData = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/communication/v2/reference-options');
      setRefs(rRes.data?.data || {});
      if (isFbMode) {
        setFeedback((await apiClient.get('/communication/v2/feedback')).data?.data || []);
      } else {
        const params = mode === 'complaint-assign' ? { status: 'submitted' } : mode === 'complaint-resolve' ? { status: 'assigned' } : {};
        setComplaints((await apiClient.get('/communication/v2/complaints', { params })).data?.data || []);
      }
    } catch {
      toast.error('Failed to load complaints / feedback records');
    }
  }, [mode, isFbMode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitComplaint = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/communication/v2/complaints', compForm);
      toast.success(`Registered complaint ${res.data?.data?.complaint_ticket}`);
      setCompForm({ category: 'Academic', subject: '', description: '', priority: 'normal', isConfidential: false });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Complaint submission failed');
    }
  };

  const openComplaintDetail = async (id) => {
    try {
      const res = await apiClient.get(`/communication/v2/complaints/${id}`);
      setDetail(res.data?.data || null);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Access denied');
    }
  };

  const assignToStaff = async (compId) => {
    const firstStaff = refs.contacts?.[0]?.id;
    if (!firstStaff) return;
    try {
      await apiClient.post(`/communication/v2/complaints/${compId}/assign`, { assignedTo: firstStaff, assignmentNote: 'Assigned via Grievance Console' });
      toast.success('Complaint assigned cleanly');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Assignment failed');
    }
  };

  const resolveComp = async (compId) => {
    const resolutionText = window.prompt('Enter official resolution summary sent to complainant:');
    if (!resolutionText) return;
    try {
      await apiClient.patch(`/communication/v2/complaints/${compId}/status`, { status: 'resolved', resolutionText });
      toast.success('Complaint resolved & complainant notified');
      loadData();
      if (detail?.complaint?.id === compId) openComplaintDetail(compId);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Resolution failed');
    }
  };

  const addPrivateNote = async (e) => {
    e.preventDefault();
    if (!detail?.complaint?.id || !internalNote.trim()) return;
    try {
      await apiClient.post(`/communication/v2/complaints/${detail.complaint.id}/internal-notes`, { note: internalNote.trim() });
      setInternalNote('');
      openComplaintDetail(detail.complaint.id);
    } catch {
      toast.error('Failed to add internal note');
    }
  };

  const submitFeedback = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/v2/feedback', fbForm);
      toast.success('Feedback submitted separately from grievances');
      setFbForm({ category: 'academic', title: '', description: '', isAnonymous: false });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Feedback failed');
    }
  };

  const reviewFb = async (id) => {
    const publishedResponse = window.prompt('Enter authorized public response / action taken:') || 'Reviewed by Administration';
    try {
      await apiClient.patch(`/communication/v2/feedback/${id}/review`, { status: 'reviewed', publishedResponse });
      toast.success('Feedback reviewed cleanly');
      loadData();
    } catch {
      toast.error('Review failed');
    }
  };

  const titles = {
    complaints: 'Complaints & Grievance Registry',
    'submit-complaint': 'Submit Formal Complaint',
    'complaint-tracking': 'Complaint Status Tracking & History',
    'complaint-assign': 'Complaint Triage & Assignment',
    'complaint-resolve': 'Complaint Investigation & Resolution',
    feedback: 'Suggestions & Feedback Desk',
    'feedback-review': 'Suggestions & Feedback Review Queue',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Grievance & Feedback Governance</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {isFbMode ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={submitFeedback} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Submit Suggestion / Feedback</h2>
              <select value={fbForm.category} onChange={(e) => setFbForm((p) => ({ ...p, category: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {['academic', 'teaching', 'facility', 'administrative', 'event', 'general'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input value={fbForm.title} onChange={(e) => setFbForm((p) => ({ ...p, title: e.target.value }))} placeholder="Suggestion title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <textarea value={fbForm.description} onChange={(e) => setFbForm((p) => ({ ...p, description: e.target.value }))} rows={3} placeholder="Details..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <label className="flex items-center gap-2"><input type="checkbox" checked={fbForm.isAnonymous} onChange={(e) => setFbForm((p) => ({ ...p, isAnonymous: e.target.checked }))} /> Submit Anonymously (Identity Masked)</label>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Submit Feedback</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              {feedback.map((f) => (
                <div key={f.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between items-start gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{f.feedback_code} • {f.title}</div>
                    <div className="text-slate-500">By: {f.display_author} • Status: <strong>{f.status}</strong></div>
                    <p className="text-slate-700 mt-1">{f.description}</p>
                    {f.published_response && <div className="text-emerald-700 font-semibold mt-1">Response: {f.published_response}</div>}
                  </div>
                  <button onClick={() => reviewFb(f.id)} className="px-3 py-1 rounded-lg bg-blue-600 text-white font-semibold">Review</button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={submitComplaint} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Register Complaint</h2>
              <select value={compForm.category} onChange={(e) => setCompForm((p) => ({ ...p, category: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {['Academic', 'Faculty-related', 'Administration', 'Classroom facilities', 'Infrastructure', 'Library', 'Laboratory', 'Fee-related', 'Examination', 'Other'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input value={compForm.subject} onChange={(e) => setCompForm((p) => ({ ...p, subject: e.target.value }))} placeholder="Complaint Subject" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <textarea value={compForm.description} onChange={(e) => setCompForm((p) => ({ ...p, description: e.target.value }))} rows={3} placeholder="Describe issue..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <label className="flex items-center gap-2"><input type="checkbox" checked={compForm.isConfidential} onChange={(e) => setCompForm((p) => ({ ...p, isConfidential: e.target.checked }))} /> Confidential Escalation</label>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Submit Complaint</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              {complaints.map((c) => (
                <div key={c.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{c.complaint_ticket} • {c.subject}</div>
                    <div className="text-slate-500">{c.category} • Priority: {c.priority} • Status: <strong>{c.status}</strong> {c.is_confidential ? '• CONFIDENTIAL' : ''}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <button onClick={() => openComplaintDetail(c.id)} className="px-2.5 py-1 rounded-lg bg-slate-100 font-semibold">Track & Notes</button>
                    {c.status === 'submitted' && <button onClick={() => assignToStaff(c.id)} className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-semibold">Assign</button>}
                    {c.status !== 'resolved' && c.status !== 'closed' && <button onClick={() => resolveComp(c.id)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Resolve</button>}
                  </div>
                </div>
              ))}
              {detail && (
                <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-900">Ticket Detail: {detail.complaint?.complaint_ticket}</div>
                  <div className="text-slate-600">Internal Staff Notes ({detail.internalNotes?.length || 0}):</div>
                  {(detail.internalNotes || []).map((n) => (
                    <div key={n.id} className="p-2 rounded bg-white border border-slate-200">{n.author_email}: {n.note}</div>
                  ))}
                  <form onSubmit={addPrivateNote} className="flex gap-2">
                    <input value={internalNote} onChange={(e) => setInternalNote(e.target.value)} placeholder="Add private staff investigation note (hidden from complainant)..." className="flex-1 px-3 py-1.5 border border-slate-200 rounded-xl bg-white" />
                    <button type="submit" className="px-3 py-1.5 rounded-xl bg-slate-800 text-white font-semibold">Save Note</button>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
