import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Megaphone, Plus, Globe, PauseCircle, CheckCircle2, FileText } from 'lucide-react';
import apiClient from '../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from './ChairmanShared';
import { AdmissionApprovalTab } from '../superadmin/tabs/AdmissionApprovalTab';

export const ChairmanAdmissionsCentre = ({ mode = 'campaigns' }) => {
  const [notice, setNotice] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    id: null,
    title: '',
    academic_year: '2026-2027',
    start_date: '2026-04-01',
    end_date: '2026-07-31',
    application_fee: 500,
    prospectus_url: '',
    instructions: '',
    status: 'published',
  });

  const showToast = (message, type = 'success') => setNotice({ message, type });

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/admissions/campaigns');
      const list = res?.data?.campaigns || res?.data || [];
      setCampaigns(Array.isArray(list) ? list : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const handleSaveCampaign = async (e) => {
    e.preventDefault();
    try {
      if (form.id) {
        await apiClient.patch(`/chairman-control/campaigns/${form.id}`, form);
        showToast(`Admission campaign "${form.title}" updated.`);
      } else {
        await apiClient.post('/admissions/campaigns', form);
        showToast(`Admission campaign "${form.title}" created.`);
      }
      setShowForm(false);
      setForm({ id: null, title: '', academic_year: '2026-2027', start_date: '2026-04-01', end_date: '2026-07-31', application_fee: 500, prospectus_url: '', instructions: '', status: 'published' });
      await loadCampaigns();
    } catch (err) {
      showToast(err?.message || 'Unable to save campaign.', 'error');
    }
  };

  const handleStatusChange = async (camp, nextStatus) => {
    try {
      if (nextStatus === 'published') {
        await apiClient.post(`/admissions/campaigns/${camp.id}/publish`).catch(() =>
          apiClient.patch(`/chairman-control/campaigns/${camp.id}`, { status: 'published' })
        );
      } else {
        await apiClient.patch(`/chairman-control/campaigns/${camp.id}`, { status: nextStatus });
      }
      showToast(`Campaign "${camp.title}" updated to ${nextStatus}.`);
      await loadCampaigns();
    } catch (err) {
      showToast(err?.message || 'Failed to update campaign status.', 'error');
    }
  };

  if (mode === 'applications' || mode === 'approvals') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Admissions Management • Part 6"
          title={mode === 'approvals' ? 'Admission Approval & Enrollment Desk' : 'All Admission Applications'}
          subtitle="Review applicant dossiers, verify academic certificates, apply merit scholarships, approve/reject/waitlist, and convert approved offers directly into official Student profiles."
          actions={
            <Link
              to="/dashboard/chairman/admissions/campaigns"
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              Manage Campaigns
            </Link>
          }
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
          <AdmissionApprovalTab showNotification={(msg, type) => showToast(msg, type)} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Admissions Management • Part 6"
        title="Admission Campaigns & Public Windows"
        subtitle="Create and control public online admission campaigns, eligibility notes, prospectus links, and open/pause/close intake windows."
        actions={
          <div className="flex items-center gap-2">
            <ExportCsvButton
              filename="admission-campaigns.csv"
              columns={[
                { key: 'title', label: 'Campaign Title' },
                { key: 'academic_year', label: 'Academic Year' },
                { key: 'start_date', label: 'Start Date' },
                { key: 'end_date', label: 'End Date' },
                { key: 'status', label: 'Status' },
              ]}
              rows={campaigns}
            />
            <button
              type="button"
              onClick={() => {
                setForm({ id: null, title: '', academic_year: '2026-2027', start_date: '2026-04-01', end_date: '2026-07-31', application_fee: 500, prospectus_url: '', instructions: '', status: 'published' });
                setShowForm(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Create Campaign</span>
            </button>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {showForm && (
        <form onSubmit={handleSaveCampaign} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">{form.id ? 'Edit Admission Campaign' : 'Create Admission Campaign'}</h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-slate-500">Cancel</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Campaign Title *</label>
              <input required placeholder="Intermediate Admissions 2026-27" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Academic Year *</label>
              <input required value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Start Date</label>
              <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Last Date to Apply</label>
              <input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Application Fee (INR)</label>
              <input type="number" min={0} value={form.application_fee} onChange={(e) => setForm({ ...form, application_fee: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Prospectus PDF / Link</label>
              <input placeholder="https://..." value={form.prospectus_url} onChange={(e) => setForm({ ...form, prospectus_url: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="published">Published (Live)</option>
                <option value="draft">Draft</option>
                <option value="paused">Paused</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Instructions & Eligibility Criteria</label>
            <textarea rows={2} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">
              {form.id ? 'Save Campaign' : 'Launch Campaign'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">Loading admission campaigns...</div>
        ) : campaigns.map((camp) => (
          <div key={camp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600">
                  <Megaphone className="w-4 h-4" />
                  <span>{camp.academic_year || '2026-2027'}</span>
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  camp.status === 'published' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                  camp.status === 'paused' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'
                }`}>
                  {camp.status || 'draft'}
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 mt-2">{camp.title}</h3>
              <p className="text-xs text-slate-500 mt-1">{camp.instructions || 'Online application window for eligible applicants.'}</p>
              <div className="mt-3 text-[11px] text-slate-500 flex flex-wrap gap-4">
                <span>Window: {camp.start_date?.slice(0, 10) || 'Open'} → {camp.end_date?.slice(0, 10) || 'Rolling'}</span>
                {camp.prospectus_url && (
                  <a href={camp.prospectus_url} target="_blank" rel="noreferrer" className="text-blue-600 font-semibold inline-flex items-center gap-1 hover:underline">
                    <FileText className="w-3 h-3" /> Prospectus
                  </a>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setForm({
                    id: camp.id, title: camp.title || '', academic_year: camp.academic_year || '2026-2027',
                    start_date: camp.start_date?.slice(0, 10) || '', end_date: camp.end_date?.slice(0, 10) || '',
                    application_fee: camp.application_fee ?? 500, prospectus_url: camp.prospectus_url || '',
                    instructions: camp.instructions || '', status: camp.status || 'draft',
                  });
                  setShowForm(true);
                }}
                className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700"
              >
                Edit
              </button>
              {camp.status !== 'published' && (
                <button type="button" onClick={() => handleStatusChange(camp, 'published')} className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1">
                  <Globe className="w-3 h-3" /> Publish
                </button>
              )}
              {camp.status === 'published' && (
                <button type="button" onClick={() => handleStatusChange(camp, 'paused')} className="px-2.5 py-1 rounded border border-amber-200 text-amber-700 hover:bg-amber-50 inline-flex items-center gap-1">
                  <PauseCircle className="w-3 h-3" /> Pause
                </button>
              )}
              {camp.status !== 'closed' && (
                <button type="button" onClick={() => handleStatusChange(camp, 'closed')} className="px-2.5 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100">
                  Close
                </button>
              )}
              <Link to="/dashboard/chairman/admissions/approvals" className="ml-auto text-blue-600 hover:underline inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Applications Queue →
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ChairmanAdmissionsCentre;
