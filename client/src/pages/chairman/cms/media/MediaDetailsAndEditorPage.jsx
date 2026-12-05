import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Crop,
  History,
  Info,
  Layers,
  Save,
  Trash2,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { formatBytes, resolveMediaUrl } from '../../../../components/media/mediaUtils';
import MediaImageEditor from '../../../../components/media/MediaImageEditor';

export const MediaDetailsAndEditorPage = ({ mode = 'details' }) => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [allAssets, setAllAssets] = useState([]);
  const [selectedId, setSelectedId] = useState(id || '');
  const [asset, setAsset] = useState(null);
  const [metaForm, setMetaForm] = useState({ title: '', alt_text: '', caption: '', category: 'general' });
  const [loading, setLoading] = useState(true);
  const [savingMeta, setSavingMeta] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (id) setSelectedId(id);
  }, [id]);

  // Load picker list so visiting /media/editor or /media/crop directly lets the user switch or auto-pick the newest image
  const loadAssetList = useCallback(async () => {
    try {
      const res = await apiClient.get('/media', { params: { limit: 40 } });
      const list = res?.data?.items || [];
      setAllAssets(list);
      if (!selectedId && list.length > 0) {
        setSelectedId(list[0].id);
      }
    } catch {
      // ignore
    }
  }, [selectedId]);

  const loadDetails = useCallback(async (targetId) => {
    if (!targetId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.get(`/media/${targetId}`);
      const d = res?.data || null;
      setAsset(d);
      if (d) {
        setMetaForm({
          title: d.title || '',
          alt_text: d.alt_text || '',
          caption: d.caption || '',
          category: d.category || 'general',
        });
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load image details.' });
      setAsset(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssetList();
  }, [loadAssetList]);

  useEffect(() => {
    if (selectedId) {
      loadDetails(selectedId);
    } else {
      setLoading(false);
    }
  }, [selectedId, loadDetails]);

  const handleSaveMetadata = async (e) => {
    e.preventDefault();
    if (!asset?.id) return;
    setSavingMeta(true);
    try {
      const res = await apiClient.patch(`/media/${asset.id}`, metaForm);
      setAsset(res?.data || asset);
      setNotice({ type: 'success', message: 'Image metadata updated.' });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save metadata.' });
    } finally {
      setSavingMeta(false);
    }
  };

  const handleRestoreVersion = async (versionId) => {
    if (!asset?.id) return;
    try {
      const res = await apiClient.post(`/media/${asset.id}/restore-version/${versionId}`);
      setAsset(res?.data || asset);
      setNotice({ type: 'success', message: 'Restored selected version cleanly.' });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Restore failed.' });
    }
  };

  const handleSafeDelete = async () => {
    if (!asset?.id) return;
    try {
      await apiClient.delete(`/media/${asset.id}`);
      setNotice({ type: 'success', message: 'Deleted media asset.' });
      navigate('/admin/website/media/all');
    } catch (err) {
      const usages = Array.isArray(err?.details) ? err.details : err?.details?.usages;
      setNotice({
        type: 'error',
        message: usages?.length
          ? `Blocked: referenced on ${usages.map((u) => u.entity_key || u.entity_type).join(', ')}.`
          : err?.message || 'Cannot delete asset.',
      });
    }
  };

  const headerMeta = {
    details: { title: 'Image Details, Usage & Versions', subtitle: 'Inspect image variants, homepage usage locations, SHA-256 verification, and version history.' },
    editor: { title: 'Interactive Image Editor', subtitle: 'Adjust brightness, contrast, saturation, sharpness, crop, focal point, and preview inside Homepage sections.' },
    crop: { title: 'Crop and Resize Studio', subtitle: 'Non-destructive aspect-ratio cropping, rotation, resize width optimization, and mobile/desktop Homepage preview.' },
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={headerMeta[mode].title}
        subtitle={headerMeta[mode].subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {allAssets.length > 0 && (
              <select
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  navigate(`/admin/website/media/${mode}/${e.target.value}`);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold max-w-[240px]"
              >
                {allAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.width || '?'}x{a.height || '?'})
                  </option>
                ))}
              </select>
            )}
            <Link to="/admin/website/media/all" className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">
              All Images
            </Link>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading image workspace...
        </div>
      ) : !asset ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2 text-xs text-slate-500">
          <p>No image selected or the media library is empty.</p>
          <Link to="/admin/website/media/upload" className="inline-block text-blue-600 font-semibold hover:underline">
            Upload your first image →
          </Link>
        </div>
      ) : mode === 'editor' || mode === 'crop' ? (
        <MediaImageEditor
          asset={asset}
          onAssetUpdated={(updated) => setAsset(updated)}
          onAppliedToSection={() => loadDetails(asset.id)}
          onNotify={(n) => setNotice(n)}
        />
      ) : (
        /* DETAILS MODE */
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                <img
                  src={resolveMediaUrl(asset.variantUrls?.large || asset.variantUrls?.original || asset.url)}
                  alt={asset.alt_text || asset.title}
                  className="w-full max-h-80 object-contain mx-auto"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <Link
                  to={`/admin/website/media/editor/${asset.id}`}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700"
                >
                  <Crop className="w-3.5 h-3.5" /> Open Image Editor
                </Link>
                <button
                  type="button"
                  onClick={handleSafeDelete}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Safe Delete
                </button>
              </div>
              <div className="text-[11px] text-slate-600 space-y-1 border-t border-slate-100 pt-3">
                <div><strong>Original File:</strong> {asset.original_filename || asset.file_name}</div>
                <div><strong>Format / Size:</strong> {asset.mime_type} • {formatBytes(asset.file_size_bytes)}</div>
                <div><strong>Dimensions:</strong> {asset.width || '?'} x {asset.height || '?'} px</div>
                <div><strong>Uploaded By:</strong> {asset.uploaded_by_name || 'Admin'}</div>
                <div>
                  <strong>Storage Verification:</strong>{' '}
                  <span className={asset.storageHealthy !== false ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'}>
                    {asset.storageHealthy !== false ? 'Verified on Storage' : 'Missing Binary Object'}
                  </span>
                </div>
                <div className="truncate"><strong>SHA-256:</strong> <code className="text-[10px]">{asset.checksum || 'N/A'}</code></div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <form onSubmit={handleSaveMetadata} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-blue-600" /> Editable Metadata
                  </h3>
                  <button
                    type="submit"
                    disabled={savingMeta}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" /> {savingMeta ? 'Saving...' : 'Save Metadata'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Display Title</label>
                    <input value={metaForm.title} onChange={(e) => setMetaForm((f) => ({ ...f, title: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Category</label>
                    <input value={metaForm.category} onChange={(e) => setMetaForm((f) => ({ ...f, category: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-700 block mb-1">Alt Text (SEO & Accessibility)</label>
                    <input value={metaForm.alt_text} onChange={(e) => setMetaForm((f) => ({ ...f, alt_text: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-700 block mb-1">Caption</label>
                    <input value={metaForm.caption} onChange={(e) => setMetaForm((f) => ({ ...f, caption: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                </div>
              </form>

              {/* Where Used */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-600" /> Current Website Usage ({(asset.usages || []).length})
                </h3>
                {(asset.usages || []).length === 0 ? (
                  <p className="text-slate-500">Not currently bound to any published or draft homepage section.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {asset.usages.map((u) => (
                      <div key={u.id} className="py-2 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-900">{u.entity_id || u.entity_type}</span>
                          <span className="text-slate-500 ml-2">field: <code>{u.field_key}</code></span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${u.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {u.is_published ? 'Published Live' : 'Draft Binding'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Version History */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-blue-600" /> Non-Destructive Version History
                </h3>
                <div className="divide-y divide-slate-100">
                  {(asset.versions || []).map((v) => {
                    const isCurrent = v.id === asset.current_version_id;
                    return (
                      <div key={v.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>Version v{v.version_number}</span>
                            {v.is_original && <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px]">Original Master</span>}
                            {isCurrent && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px]">
                                <CheckCircle2 className="w-3 h-3" /> Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {v.width}x{v.height}px • {formatBytes(v.file_size_bytes)} • {v.transformation_metadata?.save_note || 'Processed version'}
                          </div>
                        </div>
                        {!isCurrent && (
                          <button
                            type="button"
                            onClick={() => handleRestoreVersion(v.id)}
                            className="px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100"
                          >
                            Restore Version
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Per-Asset Activity */}
          {(asset.activityLogs || []).length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-xs">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-600" /> Recent Events for This Asset
              </h3>
              <div className="divide-y divide-slate-100">
                {asset.activityLogs.slice(0, 10).map((log) => (
                  <div key={log.id} className="py-2 flex justify-between gap-2">
                    <span className="text-slate-700 font-medium">
                      {log.action?.replace(/_/g, ' ')} {log.metadata?.sectionKey ? `(${log.metadata.sectionKey})` : ''}
                    </span>
                    <span className="text-slate-400 shrink-0">{new Date(log.created_at).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MediaDetailsAndEditorPage;
