import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, CheckCircle2, Clock, History, RotateCcw } from 'lucide-react';
import apiClient from '../../../../api/client';
import { usePublicCms } from '../../../../context/PublicCmsContext';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import HomepageDraftToolbar from './HomepageDraftToolbar';

export const HomepageVersionsHistoryPage = ({ mode = 'versions' }) => {
  const { refresh: refreshPublic } = usePublicCms();
  const [draftState, setDraftState] = useState(null);
  const [versions, setVersions] = useState([]);
  const [revisions, setRevisions] = useState([]);
  const [scheduleAt, setScheduleAt] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [draftRes, verRes, revRes] = await Promise.allSettled([
        apiClient.get('/cms/homepage/draft'),
        apiClient.get('/cms/homepage/versions'),
        apiClient.get('/cms/homepage/revisions'),
      ]);
      if (draftRes.status === 'fulfilled') setDraftState(draftRes.value?.data || null);
      if (verRes.status === 'fulfilled' && Array.isArray(verRes.value?.data)) setVersions(verRes.value.data);
      if (revRes.status === 'fulfilled' && Array.isArray(revRes.value?.data)) setRevisions(revRes.value.data);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load homepage history' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSchedulePublish = async (e) => {
    e.preventDefault();
    if (!scheduleAt) return;
    try {
      await apiClient.post('/cms/homepage/publish', {
        change_note: changeNote || 'Scheduled homepage release',
        scheduled_at: new Date(scheduleAt).toISOString(),
      });
      setNotice({ type: 'success', message: `Scheduled homepage release for ${new Date(scheduleAt).toLocaleString()}.` });
      setScheduleAt('');
      setChangeNote('');
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Failed to schedule publication' });
    }
  };

  const handleRestore = async (ver, publishNow = false) => {
    const label = publishNow ? 'restore and immediately publish' : 'restore into draft';
    if (!window.confirm(`Are you sure you want to ${label} Homepage v${ver.version_number}?`)) return;
    try {
      await apiClient.post(`/cms/homepage/versions/${ver.id}/restore`, { publishNow });
      if (publishNow) await refreshPublic?.();
      setNotice({
        type: 'success',
        message: publishNow
          ? `Restored & published Homepage v${ver.version_number}.`
          : `Restored Homepage v${ver.version_number} into Draft for review.`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Restore failed' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Management • Versioning & Governance"
        title={mode === 'versions' ? 'Drafts, Scheduled & Published Versions' : 'Homepage Change & Revision History'}
        subtitle={
          mode === 'versions'
            ? 'Manage active drafts, schedule future publications, and restore any prior published homepage snapshot.'
            : 'Immutable audit trail of every section, theme, footer, and navigation change.'
        }
      />
      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} onClear={() => setNotice(null)} />}
      <HomepageDraftToolbar draftState={draftState} onRefresh={loadData} onNotice={setNotice} />

      {mode === 'versions' && (
        <div className="space-y-6 text-xs">
          <form onSubmit={handleSchedulePublish} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="font-semibold text-slate-700 block mb-1">Publication Note</label>
              <input value={changeNote} onChange={(e) => setChangeNote(e.target.value)} placeholder="e.g. Admissions 2026–27 Campaign Launch" className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Schedule Date & Time</label>
              <input type="datetime-local" required value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold">
              <Calendar className="w-3.5 h-3.5" /> Schedule Draft Release
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Homepage Configuration Snapshots</h2>
            {loading ? (
              <div className="py-6 text-center text-slate-500">Loading version snapshots...</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {versions.map((v) => (
                  <div key={v.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">v{v.version_number}</span>
                        <span className="font-bold text-sm text-slate-900">{v.name}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${v.is_active ? 'bg-emerald-50 text-emerald-700' : v.status === 'SCHEDULED' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>
                          {v.is_active ? 'Currently Live' : v.status}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-1">{v.change_note || 'Homepage snapshot'}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {v.published_by_name || v.created_by_name || 'System'} • {new Date(v.published_at || v.scheduled_at || v.created_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRestore(v, false)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 font-semibold text-slate-800"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Load into Draft
                      </button>
                      {!v.is_active && (
                        <button
                          type="button"
                          onClick={() => handleRestore(v, true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Restore & Publish
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-blue-600" /> Homepage Content Change Audit Log
          </h2>
          {loading ? (
            <div className="py-6 text-center text-slate-500">Loading audit history...</div>
          ) : revisions.length === 0 ? (
            <div className="py-6 text-center text-slate-500">No homepage revision entries recorded yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {revisions.map((r) => (
                <div key={r.id} className="py-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                        {r.entity_type}:{r.entity_id}
                      </span>
                      <span className="font-bold text-slate-900">{r.change_summary}</span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      <Clock className="w-3 h-3 inline mr-1" />
                      {r.changed_by_name || 'Admin'} • {new Date(r.changed_at).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HomepageVersionsHistoryPage;
