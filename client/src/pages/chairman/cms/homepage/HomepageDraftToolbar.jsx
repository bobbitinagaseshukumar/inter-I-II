import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Eye, RotateCcw, Rocket, ExternalLink } from 'lucide-react';
import apiClient from '../../../../api/client';
import { usePublicCms } from '../../../../context/PublicCmsContext';
import { useSettings } from '../../../../context/SettingsContext';

export const HomepageDraftToolbar = ({ draftState, onRefresh, onNotice, hasUnsavedLocal = false }) => {
  const { refresh: refreshPublic } = usePublicCms();
  const { refreshSettings } = useSettings();
  const [busy, setBusy] = useState(false);

  const handlePublish = async () => {
    setBusy(true);
    try {
      await apiClient.post('/cms/homepage/publish', {
        change_note: 'Published via Chairman Website Management',
        expected_version: draftState?.homepageVersion,
      });
      await Promise.all([onRefresh?.(), refreshPublic?.(), refreshSettings?.()]);
      onNotice?.({ type: 'success', message: 'Draft changes published live to the public college homepage.' });
    } catch (err) {
      onNotice?.({ type: 'error', message: err?.response?.data?.message || err?.message || 'Publish failed' });
    } finally {
      setBusy(false);
    }
  };

  const handleDiscard = async () => {
    if (!window.confirm('Discard all unpublished homepage draft changes and revert to the live published state?')) return;
    setBusy(true);
    try {
      await apiClient.post('/cms/homepage/discard-draft');
      await onRefresh?.();
      onNotice?.({ type: 'success', message: 'Unpublished draft discarded.' });
    } catch (err) {
      onNotice?.({ type: 'error', message: err?.response?.data?.message || err?.message || 'Discard failed' });
    } finally {
      setBusy(false);
    }
  };

  const hasDraft = Boolean(draftState?.hasDraft);
  const version = draftState?.homepageVersion || 1;

  return (
    <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${hasDraft ? 'bg-amber-50/70 border-amber-200' : 'bg-white border-slate-200'}`}>
      <div className="flex flex-wrap items-center gap-2.5">
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold ${hasDraft ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>
          {hasDraft ? <Clock className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
          {hasDraft ? 'Unpublished Draft Active' : 'Live Synced'}
        </span>
        <span className="font-mono text-slate-500">Published v{version}</span>
        {hasUnsavedLocal && (
          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-semibold">
            Unsaved edits in form
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          to="/admin/website/homepage/preview"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 font-semibold text-slate-700"
        >
          <Eye className="w-3.5 h-3.5" /> Preview Draft
        </Link>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 font-semibold text-slate-700"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Live Site
        </a>
        {hasDraft && (
          <button
            type="button"
            disabled={busy}
            onClick={handleDiscard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 font-semibold disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Discard Draft
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={handlePublish}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
        >
          <Rocket className="w-3.5 h-3.5" /> {busy ? 'Publishing...' : 'Publish Live'}
        </button>
      </div>
    </div>
  );
};

export default HomepageDraftToolbar;
