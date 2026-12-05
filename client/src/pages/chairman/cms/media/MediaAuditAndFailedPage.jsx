import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, RefreshCw, Replace, Trash2 } from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { formatBytes, resolveMediaUrl } from '../../../../components/media/mediaUtils';

export const MediaAuditAndFailedPage = ({ mode = 'activity' }) => {
  const [rows, setRows] = useState([]);
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'replacements') {
        const res = await apiClient.get('/media/replacement-history');
        setRows(res?.data || []);
      } else if (mode === 'failed') {
        const res = await apiClient.get('/media/failed-uploads');
        setRows(res?.data || []);
      } else {
        const res = await apiClient.get('/media/activity-logs', {
          params: { limit: 150 },
        });
        const list = res?.data || [];
        setRows(actionFilter ? list.filter((r) => r.action === actionFilter) : list);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load history records.' });
    } finally {
      setLoading(false);
    }
  }, [mode, actionFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCleanupFailed = async (jobId) => {
    try {
      await apiClient.post(`/media/failed-uploads/${jobId}/cleanup`);
      setNotice({ type: 'success', message: 'Failed job dismissed and cleaned up.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Cleanup failed.' });
    }
  };

  const titleMap = {
    replacements: 'Image Replacement History',
    failed: 'Failed Uploads & Validation Rejections',
    activity: 'Media Activity History',
  };

  const subtitleMap = {
    replacements: 'Audit log of every homepage section, hero, campus showcase, and footer image replacement.',
    failed: 'Inspect blocked executables, corrupted files, size violations, or processing errors and clean up failed jobs.',
    activity: 'Complete chronological log of uploads, transformations, restores, metadata updates, and safe deletions.',
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={titleMap[mode]}
        subtitle={subtitleMap[mode]}
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <Link to="/admin/website/media/all" className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800">
              All Images
            </Link>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {mode === 'activity' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-2 text-xs">
          {[
            { value: '', label: 'All Events' },
            { value: 'UPLOAD_MEDIA', label: 'Uploads' },
            { value: 'TRANSFORM_MEDIA_VERSION', label: 'Crops & Edits' },
            { value: 'REPLACE_HOMEPAGE_IMAGE', label: 'Homepage Replacements' },
            { value: 'RESTORE_MEDIA_VERSION', label: 'Restores' },
            { value: 'DELETE_MEDIA', label: 'Deletions' },
          ].map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setActionFilter(f.value)}
              className={`px-3 py-1.5 rounded-lg font-semibold border ${
                actionFilter === f.value ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading {titleMap[mode]}...
        </div>
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2 text-xs text-slate-500">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
          <div className="font-bold text-slate-800">No records in this view yet.</div>
        </div>
      ) : mode === 'failed' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
              <tr>
                <th className="p-3">Attempted File</th>
                <th className="p-3">Stage</th>
                <th className="p-3">Failure Reason</th>
                <th className="p-3">Uploader</th>
                <th className="p-3">Timestamp</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50">
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{job.original_filename || 'Unknown file'}</div>
                    <div className="text-[11px] text-slate-500">
                      {job.mime_type || 'unknown'} • {formatBytes(job.file_size_bytes)}
                    </div>
                  </td>
                  <td className="p-3 uppercase font-mono text-[10px] text-amber-700">{job.job_type}</td>
                  <td className="p-3 text-rose-700 font-medium max-w-md">
                    <div className="flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{job.error_message || 'Validation rejected'}</span>
                    </div>
                  </td>
                  <td className="p-3">{job.created_by_name || 'Admin'}</td>
                  <td className="p-3 text-slate-500">{new Date(job.created_at).toLocaleString()}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleCleanupFailed(job.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100"
                    >
                      <Trash2 className="w-3 h-3" /> Dismiss
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 text-xs">
          {rows.map((log) => (
            <div key={log.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50">
              <div className="flex items-center gap-3 min-w-0">
                {log.thumbnail_url ? (
                  <img src={resolveMediaUrl(log.thumbnail_url)} alt="" className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    {mode === 'replacements' ? <Replace className="w-4 h-4 text-blue-600" /> : <Clock className="w-4 h-4 text-slate-500" />}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-bold text-slate-900">
                    {log.action?.replace(/_/g, ' ')} {log.metadata?.sectionKey ? `→ ${log.metadata.sectionKey}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700">{log.actor_name || 'Admin'}</span> •{' '}
                    <span className="uppercase font-mono text-[10px] text-blue-600">{log.action}</span>
                    {log.media_title && ` • Asset: ${log.media_title}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {log.media_asset_id && (
                  <Link
                    to={`/admin/website/media/details/${log.media_asset_id}`}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 font-semibold text-slate-700 hover:bg-white"
                  >
                    Inspect Asset
                  </Link>
                )}
                <span className="text-[11px] text-slate-400">{new Date(log.created_at).toLocaleString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MediaAuditAndFailedPage;
