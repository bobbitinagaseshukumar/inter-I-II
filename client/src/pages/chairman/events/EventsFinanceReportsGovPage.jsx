import React, { useState, useEffect, useCallback } from 'react';
import { Download, Printer } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function EventsFinanceReportsGovPage({ mode = 'budget' }) {
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [sponsorships, setSponsorships] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [reports, setReports] = useState([]);
  const [reportType, setReportType] = useState('event_summary');
  const [settings, setSettings] = useState({});
  const [activity, setActivity] = useState([]);
  const [bForm, setBForm] = useState({ eventId: '', category: 'Venue', estimatedAmount: 10000, description: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rRes, eRes] = await Promise.all([apiClient.get('/events/v2/reference-options'), apiClient.get('/events/v2/events')]);
      setSettings(rRes.data?.data?.settings || {});
      const evList = eRes.data?.data || [];
      setEvents(evList);
      setBForm((p) => ({ ...p, eventId: p.eventId || evList[0]?.id || '' }));

      if (mode === 'budget') setBudgets((await apiClient.get('/events/v2/budgets')).data?.data || []);
      else if (mode === 'sponsorships') setSponsorships((await apiClient.get('/events/v2/sponsorships')).data?.data || []);
      else if (mode === 'feedback') setFeedback((await apiClient.get('/events/v2/feedback')).data?.data || []);
      else if (mode === 'reports') setReports((await apiClient.get('/events/v2/reports', { params: { type: reportType } })).data?.data || []);
      else if (mode === 'activity') setActivity((await apiClient.get('/events/v2/activity')).data?.data || []);
    } catch {
      toast.error('Failed to load event finance & governance view');
    }
  }, [mode, reportType]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitBudget = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/events/v2/budgets', { ...bForm, estimatedAmount: Number(bForm.estimatedAmount) });
      toast.success('Budget proposal saved cleanly');
      setBForm((p) => ({ ...p, description: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed');
    }
  };

  const linkToExpense = async (id) => {
    try {
      await apiClient.post(`/events/v2/budgets/${id}/action`, { action: 'LINK_EXPENSE' });
      toast.success('Submitted cleanly to Canonical Expense Management module');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Expense link failed');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/events/v2/settings', {
        requireEventApproval: Boolean(settings.require_event_approval),
        requireResultApproval: Boolean(settings.require_result_approval),
        requireAttendanceForCertificate: Boolean(settings.require_attendance_for_certificate),
        allowSingleFeedbackOnly: Boolean(settings.allow_single_feedback_only),
      });
      toast.success('Event policies updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Save failed');
    }
  };

  const exportCsv = () => {
    if (!reports.length) return;
    const cols = Object.keys(reports[0]);
    const csv = [cols.join(','), ...reports.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `events_${reportType}.csv`;
    a.click();
  };

  const titles = {
    budget: 'Event Budget Proposals & Expense Module Integration',
    sponsorships: 'Event Sponsorship & Partner Records',
    feedback: 'Participant Event Feedback Analytics',
    reports: '20-Type Events & Participation Reports',
    settings: 'Events & Credentials Governance Settings',
    activity: 'Events Audit & Approval Log',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Financial Integration & Analytics</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {mode === 'budget' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={submitBudget} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Propose Event Budget</h2>
              <select value={bForm.eventId} onChange={(e) => setBForm((p) => ({ ...p, eventId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.event_title}</option>)}
              </select>
              <input value={bForm.category} onChange={(e) => setBForm((p) => ({ ...p, category: e.target.value }))} placeholder="Category (Venue, Food, Certificates...)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <input type="number" value={bForm.estimatedAmount} onChange={(e) => setBForm((p) => ({ ...p, estimatedAmount: e.target.value }))} placeholder="Estimated Amount" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Submit Budget Line</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              {budgets.map((b) => (
                <div key={b.id} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-slate-900">{b.event_title} • {b.category} (₹{Number(b.estimated_amount).toLocaleString()})</div>
                    <div className="text-slate-500">Budget Status: <strong>{b.status}</strong> {b.request_number ? `• Expense: ${b.request_number} (${b.expense_status})` : ''}</div>
                  </div>
                  {!b.expense_request_id && <button onClick={() => linkToExpense(b.id)} className="px-3 py-1 rounded bg-emerald-600 text-white font-semibold">Approve & Push to Expenses</button>}
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'sponsorships' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
            {sponsorships.map((s) => (
              <div key={s.id} className="p-3 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900">{s.sponsor_name} ({s.contribution_type}) — ₹{Number(s.amount || 0).toLocaleString()}</div>
                <div className="text-slate-500">{s.event_title} • {s.sponsor_category}</div>
              </div>
            ))}
            {!sponsorships.length && <p className="text-slate-400 py-8 text-center">No sponsorships recorded yet.</p>}
          </div>
        )}

        {mode === 'feedback' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
            {feedback.map((f) => (
              <div key={f.id} className="p-3 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900">{f.event_title} — Overall {f.overall_rating}/5</div>
                <div className="text-slate-500">{f.suggestions || 'No suggestions'}</div>
              </div>
            ))}
            {!feedback.length && <p className="text-slate-400 py-8 text-center">No participant feedback submitted yet.</p>}
          </div>
        )}

        {mode === 'reports' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4 text-xs">
            <div className="flex flex-wrap justify-between gap-2">
              <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-semibold">
                {['event_summary', 'branch_participation', 'event_budget', 'certificate_generation', 'venue_utilization'].map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, ' ').toUpperCase()}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <button onClick={exportCsv} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 font-semibold"><Download className="w-3.5 h-3.5" /> CSV</button>
                <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-blue-600 text-white font-semibold"><Printer className="w-3.5 h-3.5" /> Print PDF</button>
              </div>
            </div>
            <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 overflow-x-auto text-[11px]">{JSON.stringify(reports, null, 2)}</pre>
          </div>
        )}

        {mode === 'settings' && (
          <form onSubmit={saveSettings} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs max-w-xl">
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settings.require_event_approval)} onChange={(e) => setSettings((p) => ({ ...p, require_event_approval: e.target.checked }))} /> Require Principal / Chairman Approval Before Event Publication</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settings.require_attendance_for_certificate)} onChange={(e) => setSettings((p) => ({ ...p, require_attendance_for_certificate: e.target.checked }))} /> Require Verified Event Attendance Before Issuing Certificates</label>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Event Policies</button>
          </form>
        )}

        {mode === 'activity' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2 text-xs">
            {activity.map((l) => (
              <div key={l.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                <span><strong>{l.action}</strong> • {l.actor_email || l.actor_role}</span>
                <span className="text-slate-400">{new Date(l.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
